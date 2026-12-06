import path from "node:path";
import {fileURLToPath} from "node:url";
import {readJSON, boundedRead, utf8, sha, assertSchema, canonical} from "./io.mjs";
import {calculate, day} from "./arithmetic.mjs";
const schema = readJSON(fileURLToPath(new URL("../schemas/ledger-1.0.json",import.meta.url)));
const need = (ok,msg)=>{if(!ok) throw Error(msg);};
function webRef(s) {
  need(/^https?:\/\/[^\s\\]+$/i.test(s),"Invalid HTTP(S) reference");
  const url = new URL(s);
  need(url.hostname && !url.username && !url.password,"Invalid reference authority");
  return url;
}
function timestamp(s) {
  need(typeof s==="string" && /^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?Z$/.test(s),"Expected UTC timestamp");
  day(s.slice(0,10));
}
function publishedDate(s) {
  if(s===null)return;
  if(/^\d{4}$/.test(s))return;
  if(/^\d{4}-\d\d$/.test(s)){day(s+"-01");return;}
  day(s);
}
function filename(s) {
  need(typeof s==="string" && /^[\w-][\w.-]{0,126}\.txt$/i.test(s) &&
    !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])\./i.test(s),"Capture must be a plain .txt filename");
}
function index(rows,label) {
  const map=new Map();
  for (const r of rows) {
    need(!map.has(r.id),"Duplicate "+label+" ID "+r.id);
    map.set(r.id,r);
  }
  return map;
}
function resolve(map,id) { need(map.has(id),"Unresolved reference "+id); return map.get(id); }

function checkPassages(bytes, passages) {
  const text=utf8(bytes);
  if (!passages.length) return;
  const wanted=new Set();
  for (const e of passages) {
    need(Number.isSafeInteger(e.start) && e.start>=0 && Number.isSafeInteger(e.end) && e.end>e.start,"Invalid quote bounds");
    wanted.add(e.start); wanted.add(e.end); wanted.add(e.end-1);
  }
  // Track only requested positions so an index grows with evidence, independent of line density.
  const positions=new Map();
  let index=0, pos=0, line=1, page=1, headingStart=-1, headingTitle=null, lineStart=true;
  for (const ch of text) {
    if (lineStart && ch==="#") {
      const end=text.indexOf("\n",index);
      const raw=text.slice(index,end<0?text.length:end).trimEnd();
      if (/^#{1,6} /u.test(raw)) {
        headingStart=pos;
        headingTitle=raw.replace(/^#{1,6} /u,"");
      }
    }
    if (wanted.has(pos)) positions.set(pos,{index,line,page,headingStart,headingTitle});
    index+=ch.length; pos++;
    lineStart=ch==="\n";
    if(lineStart) line++;
    if(ch==="\f") page++;
  }
  positions.set(pos,{index:text.length});
  for (const e of passages) {
    const start=positions.get(e.start), end=positions.get(e.end), last=positions.get(e.end-1);
    need(start && end && last,"Invalid quote bounds");
    need(text.slice(start.index,end.index)===e.text,"Exact quotation mismatch");
    if(e.line!==null) need(e.line===start.line,"Incorrect line");
    if(e.locator?.startsWith("page:"))
      need(e.locator==="page:"+start.page && start.page===last.page,"Invalid text page");
    else if(e.locator!==null)
      need(start.headingStart>=0 && e.locator==="section:"+start.headingTitle && start.headingStart===last.headingStart,"Invalid section");
  }
}
function *numericTokens(text) {
  const pattern=/(?<![\p{L}\p{N}_.+\-−±])(?<!\d[,/:⁄∕’'–\u00a0\u202f])(?:\d{4}-\d{2}-\d{2}|-?\d+(?:\.\d+)?)(?![\p{L}\p{N}_]|[.,/:⁄∕'’–−+\-\u00a0\u202f]\d)/gu;
  for (const match of text.matchAll(pattern)) {
    const end=match.index+match[0].length;
    if (/^ \d{3}(?:\D|$)/u.test(text.slice(end,end+5))) continue;
    if (/^\d{3}(?:\.|$)/u.test(match[0]) && /\d $/u.test(text.slice(Math.max(0,match.index-2),match.index))) continue;
    yield match;
  }
}
export function containsValue(text,value) {
  for(const match of numericTokens(text)) if(match[0]===value) return true;
  return false;
}
function containsResult(text,value,unit) {
  const labels=unit==="%"?["%","percent","per cent"]:unit==="pp"?["percentage points","percentage point","pp"]:[unit];
  for (const match of numericTokens(text)) {
    if (match[0]!==value) continue;
    const after=text.slice(match.index+value.length).trimStart();
    if (labels.some(label=>after.startsWith(label) && !/^[\p{L}\p{N}_]/u.test(after.slice(label.length)))) return true;
    const before=text.slice(0,match.index).trimEnd();
    if (/^[A-Z]{3}$/.test(unit) && before.endsWith(unit) && !/[\p{L}\p{N}_]$/u.test(before.slice(0,-unit.length))) return true;
  }
  return false;
}
function checkBoundary(l,sources) {
  const allowed=new Set(l.session.allowed_sources);
  for(const id of allowed) resolve(sources,id);
  if(l.session.mode==="SOURCE-ONLY" || allowed.size)
    for(const id of sources.keys()) need(allowed.has(id),"Source outside declared boundary "+id);
}

export function reviewDigest(l) {
  const {question,as_of,mode,allowed_sources,assumptions,limitations}=l.session;
  return sha(canonical({question,as_of,mode,allowed_sources,assumptions,limitations,
    sources:l.sources,evidence:l.evidence,claims:l.claims.map(({state,...c})=>c),
    calculations:l.calculations,contradictions:l.contradictions}));
}
const successfulReceipts=new WeakMap();
export function verify(l,root) {
  const issues=[], notes=[], groups=new Map();
  const result={mechanical:"FAIL",ledger_sha256:sha(canonical(l)),issues,notes,duplicates:[],quotes_checked:0,
    budget_basis:"operator-declared totals and limits",review_identity_basis:"operator attestation"};
  try {
    assertSchema(l,schema);
    const digest=reviewDigest(l);
    day(l.session.as_of);
    const sources=index(l.sources,"source"), evidence=index(l.evidence,"evidence"), claims=index(l.claims,"claim");
    index(l.reviews,"review");index(l.contradictions,"contradiction");index(l.calculations,"calculation");
    need(claims.size>0,"No claims");
    checkBoundary(l,sources);
    for(const [key,limit] of Object.entries(l.session.budget.limit)) {
      const used=l.session.budget.used[key];
      if(limit!==null) need(used!==null && used<=limit,"Unmeasured or exceeded budget "+key);
    }
    const byFile=new Map();
    let total=0;
    const group=(key,id)=>{if(!groups.has(key))groups.set(key,[]);groups.get(key).push(id);};
    for(const s of sources.values()) {
      if(s.ref.startsWith("local:")) need(s.ref.slice(6).trim().length>0,"Empty local label");
      else {
        const url=webRef(s.ref);
        url.hash="";
        group("url "+url.href,s.id);
      }
      for(const ref of s.redirects) webRef(ref);
      if(s.doi!==null) {
        need(/^10\.\d{4,9}\/[^\s]+$/i.test(s.doi),"Invalid DOI syntax");
        group("doi "+s.doi.toLowerCase(),s.id);
      }
      if(s.doi && !s.ref.startsWith("local:")){
        const ref=webRef(s.ref);
        if(["doi.org","dx.doi.org"].includes(ref.hostname.toLowerCase()))
          need(decodeURIComponent(ref.pathname.slice(1)).toLowerCase()===s.doi.toLowerCase(),"DOI disagrees with DOI URL");
      }
      publishedDate(s.published);publishedDate(s.modified);
      if(s.published && s.modified) {
        const precision=Math.min(s.published.length,s.modified.length);
        if(s.modified.slice(0,precision)<s.published.slice(0,precision))
          notes.push(s.id+" declares modification before publication; check the document history");
      }
      if(s.retrieved!==null) timestamp(s.retrieved);
      if(s.lineage) group("lineage "+s.lineage,s.id);
      if(s.status!=="captured") {
        need(s.capture===null && s.sha256===null,"Uncaptured source claims snapshot");
        need(s.access!==null,"Missing access limitation"); continue;
      }
      need(s.retrieved && s.extraction,"Missing capture provenance");
      filename(s.capture);
      if(!byFile.has(s.capture)) byFile.set(s.capture,{sources:[],passages:[]});
      byFile.get(s.capture).sources.push(s);
    }
    for(const e of evidence.values()) {
      const s=resolve(sources,e.source);
      if(e.source_version!==undefined && e.source_version!==null)
        need(s.version===e.source_version,"Passage version differs from source version");
      need(s.status!=="unavailable","Evidence attached to unavailable source");
      if(s.status!=="captured"){
        notes.push(e.id+" has no captured source bytes");
        need([e.start,e.end,e.line,e.locator].every(x=>x===null),"Uncheckable locator");continue;
      }
      byFile.get(s.capture).passages.push(e);
    }
    for(const [file,entry] of byFile) {
      const bytes=boundedRead(path.join(root,file),Math.min(1048576,8388608-total));
      total+=bytes.length;
      const digest=sha(bytes);
      for(const s of entry.sources) {
        need(s.sha256===digest,"Source digest mismatch "+s.id);
        group("sha256 "+digest,s.id);
      }
      checkPassages(bytes,entry.passages);
      result.quotes_checked+=entry.passages.length;
    }
    result.duplicates=Array.from(groups,([basis,ids])=>({basis,ids})).filter(g=>g.ids.length>1);
    const spans=new Map();
    for(const e of evidence.values()){
      const s=sources.get(e.source);
      if(s.status==="captured") spans.set(e.id,s.sha256+":"+e.start+":"+e.end);
    }
    const latest=new Map();
    for(const r of l.reviews){
      resolve(claims,r.claim);timestamp(r.at);
      for(const id of r.evidence) {
        const e=resolve(evidence,id), source=resolve(sources,e.source);
        if(r.review_digest===digest && source.status==="captured")
          need(Date.parse(r.at)>=Date.parse(source.retrieved),"Review predates cited capture "+id);
      }
      const prior=latest.get(r.claim);
      need(!prior || Date.parse(prior.at)<=Date.parse(r.at),"Nonchronological review events");
      latest.set(r.claim,r);
    }
    for(const h of l.validation_history){timestamp(h.at);need(/^[0-9a-f]{64}$/.test(h.ledger_sha256),"Invalid historical digest");}
    const contraryByClaim=new Map();
    for(const k of l.contradictions){
      const c=resolve(claims,k.claim);
      need(k.evidence.length && k.evidence.every(id=>c.against.includes(id)),"Unlinked contradiction");
      need(k.disposition!=="open" || c.state!=="SUPPORTED","Open contradiction on supported claim");
      if(!contraryByClaim.has(c.id)) contraryByClaim.set(c.id,new Set());
      const contrary=contraryByClaim.get(c.id);
      for(const id of k.evidence) contrary.add(id);
    }
    for(const c of claims.values()){
      const cited=[...c.support,...c.against]; cited.forEach(id=>resolve(evidence,id));
      need(!c.support.some(id=>c.against.includes(id)),"Same passage marked both for and against");
      const supportSpans=new Set(c.support.map(id=>spans.get(id)).filter(Boolean));
      need(!c.against.some(id=>supportSpans.has(spans.get(id))),"Same captured span marked both for and against");
      if(["SUPPORTED","PARTIALLY_SUPPORTED","INFERENCE"].includes(c.state)) need(c.support.length,"Missing support "+c.id);
      if(c.state==="CONTRADICTED") need(c.against.length,"Missing contrary evidence");
      if(c.state!=="SUPPORTED") need(c.limitations.length,"Missing qualification "+c.id);
      if(["forecast","hypothesis","opinion","inference","estimate","recommendation"].includes(c.type))
        need(c.state!=="SUPPORTED","Interpretation labeled established");
      if(c.against.length) need(c.against.every(id=>contraryByClaim.get(c.id)?.has(id)),"Missing contradiction disposition");
      if(c.state==="NOT_YET_VERIFIED"){notes.push(c.id+" awaits review");continue;}
      const r=latest.get(c.id);
      need(r && r.review_digest===digest && r.state===c.state && cited.every(id=>r.evidence.includes(id)),"Missing matching current semantic review "+c.id);
      if(l.session.mode==="DEEP" && r.method==="self") notes.push(c.id+" lacks separate review");
      if(c.type==="calculated" && c.state==="SUPPORTED")
        need(l.calculations.some(k=>k.claim===c.id),"Missing supporting calculation");
    }
    const evidenceValues=new Map();
    function hasOperand(e,value) {
      if(!evidenceValues.has(e.id)) evidenceValues.set(e.id,new Set(Array.from(numericTokens(e.text),match=>match[0])));
      return evidenceValues.get(e.id).has(value);
    }
    for(const c of l.calculations){
      const claim=resolve(claims,c.claim);
      for(const input of c.inputs) {
        const e=resolve(evidence,input.evidence);
        need(claim.support.includes(e.id) && hasOperand(e,input.value),"Untraced calculation input");
      }
      if(c.op==="fx") need(hasOperand(resolve(evidence,c.inputs[1]?.evidence),c.rate_date),"Untraced FX date");
      need(calculate(c)===c.result,"Calculation mismatch "+c.id);
      if(claim.type==="calculated" && claim.state==="SUPPORTED")
        need(containsResult(claim.text,c.result,c.unit),"Calculated claim lacks declared result with its unit");
    }
    result.mechanical=notes.length?"DEGRADED":"PASS";
    if(result.mechanical==="PASS") successfulReceipts.set(result,sha(canonical(result)));
  } catch(error){issues.push(error.message);}
  return result;
}

// Plain text output. JSON string quoting keeps untrusted multi-line text within field boundaries.
const quote=s=>JSON.stringify(s).replace(/[\u007f-\u009f\u2028-\u202e\u2066-\u2069]/g,c=>"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"));
export function requireCurrentPass(l,r){
  need(r?.mechanical==="PASS" && successfulReceipts.get(r)===sha(canonical(r)) &&
    r.ledger_sha256===sha(canonical(l)),"Strict export requires a matching current PASS");
}
export function report(l,r){
  requireCurrentPass(l,r);
  const lines=["VERITAS | mechanical PASS", "Question "+quote(l.session.question),"As of "+l.session.as_of,"Ledger SHA-256 "+r.ledger_sha256,
    "Scope "+l.session.mode+" | declared source IDs "+(l.session.allowed_sources.join(", ")||"(none listed)"),
    "Review identity is operator-attested. Budget totals and limits are operator-declared.",
    "Budget used "+JSON.stringify(l.session.budget.used),"Budget limits "+JSON.stringify(l.session.budget.limit)];
  for(const g of r.duplicates) lines.push("Shared source attribute "+quote(g.basis)+" "+g.ids.join(", "));
  for(const c of l.claims){
    lines.push("",c.id+" ["+c.state+"; "+c.type+"] "+quote(c.text));
    for(const [label,refs] of [["Support",c.support],["Contrary",c.against]]) if(refs.length)lines.push(label+" "+refs.join(", "));
    if(c.time)lines.push("Applies "+quote(c.time));
    for(const a of c.assumptions)lines.push("Assumption "+quote(a));
    for(const s of c.limitations)lines.push("Qualification "+quote(s));
    for(const n of l.calculations.filter(k=>k.claim===c.id))
      lines.push("Calculation "+quote(n.op)+" "+n.inputs.map(i=>quote(i.value+" "+i.unit)+" ["+i.evidence+"]").join(", ")+" = "+quote(n.result+" "+n.unit)+(n.rate_date?" | rate date "+n.rate_date:""));
    for(const k of l.contradictions.filter(k=>k.claim===c.id))
      lines.push("Contradiction "+k.evidence.join(", ")+" ["+k.disposition+"] "+quote(k.reason));
    const review=l.reviews.filter(e=>e.claim===c.id).at(-1);
    if(review)lines.push("Review "+review.method+" "+quote(review.reviewer)+" at "+review.at+" "+quote(review.reason));
  }
  lines.push("","Passages");
  for(const e of l.evidence)lines.push(e.id+" ["+e.source+"] "+quote(e.text)+
    (e.start===null?"":" | code points ["+e.start+", "+e.end+")")+(e.line===null?"":" | line "+e.line)+
    (e.locator===null?"":" | "+quote(e.locator)));
  lines.push("","Sources");
  for(const s of l.sources){
    lines.push(s.id+" "+quote(s.title)+" "+quote(s.ref)+" ["+s.status+"]");
    for(const key of ["issuer","published","modified","retrieved","extraction","jurisdiction","doi","conflicts","sha256"])
      if(s[key]!==null)lines.push(key+" "+quote(s[key]));
    if(s.access)lines.push("Access "+quote(s.access));
    if(s.lineage)lines.push("Lineage "+quote(s.lineage));
    if(s.version)lines.push("Declared version "+quote(s.version));
  }
  for(const a of l.session.assumptions)lines.push("Session assumption "+quote(a));
  for(const s of l.session.limitations)lines.push("Session limitation "+quote(s));
  return lines.join("\n")+"\n";
}
export function packet(l){
  assertSchema(l,schema);
  const sources=index(l.sources,"source"), evidence=index(l.evidence,"evidence"), claims=index(l.claims,"claim");
  checkBoundary(l,sources);
  for(const source of sources.values()) {
    if(source.status==="captured") filename(source.capture);
    else need(source.capture===null && source.sha256===null,"Uncaptured source claims snapshot");
  }
  for(const e of l.evidence) resolve(sources,e.source);
  for(const c of l.claims) for(const id of [...c.support,...c.against]) resolve(evidence,id);
  for(const d of l.contradictions) {
    resolve(claims,d.claim);
    for(const id of d.evidence) resolve(evidence,id);
  }
  for(const n of l.calculations) {
    resolve(claims,n.claim);
    for(const input of n.inputs) resolve(evidence,input.evidence);
  }
  return {assumptions:l.session.assumptions,limitations:l.session.limitations,question:l.session.question,as_of:l.session.as_of,mode:l.session.mode,allowed_sources:l.session.allowed_sources,
    review_digest:reviewDigest(l),sources:l.sources.map(({assessment,...source})=>source),
    evidence:l.evidence,calculations:l.calculations,
    disputes:l.contradictions.map(({id,claim,evidence})=>({id,claim,evidence})),
    claims:l.claims.map(({id,text,type,time,assumptions,limitations,support,against})=>({id,text,type,time,assumptions,limitations,candidates:[...support,...against].sort()}))};
}
