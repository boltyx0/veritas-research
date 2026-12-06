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

function capture(bytes) {
  const text=utf8(bytes), offsets=[0], lines=[0], pages=[0], sections=[];
  let i=0, pos=0;
  for(const ch of text) {
    i+=ch.length; offsets.push(i); pos++;
    if(ch==="\n") lines.push(pos);
    if(ch==="\f") pages.push(pos);
  }
  for(let n=0;n<lines.length;n++) {
    const raw=text.slice(offsets[lines[n]], offsets[lines[n+1]] ?? text.length).trimEnd();
    if(/^#{1,6} /.test(raw)) sections.push({pos:lines[n],title:raw.replace(/^#{1,6} /,"")});
  }
  return {text,offsets,lines,pages,sections};
}
function preceding(starts,pos,key=x=>x) {
  let lo=0, hi=starts.length;
  while(lo<hi){const m=(lo+hi)>>>1;if(key(starts[m])<=pos)lo=m+1;else hi=m;}
  return lo;
}
function checkSpan(e,c) {
  const {start,end}=e;
  need(Number.isSafeInteger(start) && Number.isSafeInteger(end) && end>start && end<c.offsets.length,"Invalid quote bounds");
  need(c.text.slice(c.offsets[start],c.offsets[end])===e.text,"Exact quotation mismatch");
  if(e.line!==null) need(e.line===preceding(c.lines,start),"Incorrect line");
  if(e.locator!==null) {
    if(e.locator.startsWith("page:")) {
      const p=preceding(c.pages,start);
      need(e.locator==="page:"+p && p===preceding(c.pages,end-1),"Invalid text page");
    } else {
      const i=preceding(c.sections,start,v=>v.pos);
      need(i>0 && e.locator==="section:"+c.sections[i-1].title && i===preceding(c.sections,end-1,v=>v.pos),"Invalid section");
    }
  }
}
export function containsValue(text,value) {
  // Only standalone ASCII fixed-point literals and ISO dates are supported.
  // Guard adjacent punctuation when it joins digits (groups, dates, fractions, exponents).
  const tokens=/(?<![\p{L}\p{N}_.+\-−])(?<!\d[,/:’'–\u00a0\u202f])(?:\d{4}-\d{2}-\d{2}|-?\d+(?:\.\d+)?)(?![\p{L}\p{N}_]|[.,/:'’–−+\-\u00a0\u202f]\d)/gu;
  return Array.from(text.matchAll(tokens),m=>m[0]).includes(value);
}

export function reviewDigest(l) {
  const {question,as_of,mode,allowed_sources,assumptions,limitations}=l.session;
  return sha(canonical({question,as_of,mode,allowed_sources,assumptions,limitations,
    sources:l.sources,evidence:l.evidence,claims:l.claims.map(({state,...c})=>c),
    calculations:l.calculations,contradictions:l.contradictions}));
}
export function verify(l,root) {
  const issues=[], notes=[], groups=new Map();
  const result={mechanical:"FAIL",ledger_sha256:sha(canonical(l)),issues,notes,duplicates:[],quotes_checked:0};
  try {
    assertSchema(l,schema);
    const digest=reviewDigest(l);
    day(l.session.as_of);
    const sources=index(l.sources,"source"), evidence=index(l.evidence,"evidence"), claims=index(l.claims,"claim");
    index(l.reviews,"review");index(l.contradictions,"contradiction");index(l.calculations,"calculation");
    need(claims.size>0,"No claims");
    for(const id of l.session.allowed_sources) resolve(sources,id);
    for(const [key,limit] of Object.entries(l.session.budget.limit)) {
      const used=l.session.budget.used[key];
      if(limit!==null) need(used!==null && used<=limit,"Unmeasured or exceeded budget "+key);
    }
    const snapshots=new Map(), byFile=new Map();
    let total=0;
    const group=(key,id)=>{if(!groups.has(key))groups.set(key,[]);groups.get(key).push(id);};
    for(const s of sources.values()) {
      if(l.session.mode==="SOURCE-ONLY") need(l.session.allowed_sources.includes(s.id),"Source outside declared boundary");
      if(s.ref.startsWith("local:")) need(s.ref.length>6,"Empty local label");
      else group("url "+webRef(s.ref).href,s.id);
      for(const ref of s.redirects) webRef(ref);
      if(s.doi!==null) need(/^10\.\d{4,9}\/[^\s]+$/i.test(s.doi),"Invalid DOI syntax");
      if(s.doi && !s.ref.startsWith("local:")){
        const ref=webRef(s.ref);
        if(["doi.org","dx.doi.org"].includes(ref.hostname.toLowerCase()))
          need(decodeURIComponent(ref.pathname.slice(1)).toLowerCase()===s.doi.toLowerCase(),"DOI disagrees with DOI URL");
      }
      publishedDate(s.published);publishedDate(s.modified);
      if(s.retrieved!==null) timestamp(s.retrieved);
      if(s.lineage) group("lineage "+s.lineage,s.id);
      if(s.status!=="captured") {
        need(s.capture===null && s.sha256===null,"Uncaptured source claims snapshot");
        need(s.access!==null,"Missing access limitation"); continue;
      }
      need(s.retrieved && s.extraction,"Missing capture provenance");
      filename(s.capture);
      if(!byFile.has(s.capture)){
        const bytes=boundedRead(path.join(root,s.capture),Math.min(1048576,8388608-total));
        total+=bytes.length;
        byFile.set(s.capture,{digest:sha(bytes),data:capture(bytes)});
      }
      const {digest,data}=byFile.get(s.capture);
      need(s.sha256===digest,"Source digest mismatch "+s.id);
      snapshots.set(s.id,data); group("sha256 "+digest,s.id);
    }
    result.duplicates=Array.from(groups,([basis,ids])=>({basis,ids})).filter(g=>g.ids.length>1);
    for(const e of evidence.values()) {
      const s=resolve(sources,e.source);
      if(e.source_version!==undefined && e.source_version!==null)
        need(s.version===e.source_version,"Passage version differs from source version");
      need(s.status!=="unavailable","Evidence attached to unavailable source");
      if(!snapshots.has(s.id)){
        notes.push(e.id+" has no captured source bytes");
        need([e.start,e.end,e.line,e.locator].every(x=>x===null),"Uncheckable locator");continue;
      }
      checkSpan(e,snapshots.get(s.id)); result.quotes_checked++;
    }
    const latest=new Map();
    for(const r of l.reviews){
      resolve(claims,r.claim);timestamp(r.at);
      r.evidence.forEach(id=>resolve(evidence,id));
      const prior=latest.get(r.claim);
      need(!prior || Date.parse(prior.at)<=Date.parse(r.at),"Nonchronological review events");
      latest.set(r.claim,r);
    }
    for(const h of l.validation_history){timestamp(h.at);need(/^[0-9a-f]{64}$/.test(h.ledger_sha256),"Invalid historical digest");}
    for(const k of l.contradictions){
      const c=resolve(claims,k.claim);
      need(k.evidence.length && k.evidence.every(id=>c.against.includes(id)),"Unlinked contradiction");
      need(k.disposition!=="open" || c.state!=="SUPPORTED","Open contradiction on supported claim");
    }
    for(const c of claims.values()){
      const cited=[...c.support,...c.against]; cited.forEach(id=>resolve(evidence,id));
      need(!c.support.some(id=>c.against.includes(id)),"Same passage marked both for and against");
      if(["SUPPORTED","PARTIALLY_SUPPORTED","INFERENCE"].includes(c.state)) need(c.support.length,"Missing support "+c.id);
      if(c.state==="CONTRADICTED") need(c.against.length,"Missing contrary evidence");
      if(c.state!=="SUPPORTED") need(c.limitations.length,"Missing qualification "+c.id);
      if(["forecast","hypothesis","opinion","inference","estimate","recommendation"].includes(c.type))
        need(c.state!=="SUPPORTED","Interpretation labeled established");
      if(c.against.length) need(l.contradictions.some(k=>k.claim===c.id) &&
        c.against.every(id=>l.contradictions.some(k=>k.claim===c.id && k.evidence.includes(id))),"Missing contradiction disposition");
      if(c.state==="NOT_YET_VERIFIED"){notes.push(c.id+" awaits review");continue;}
      const r=latest.get(c.id);
      need(r && r.review_digest===digest && r.state===c.state && cited.every(id=>r.evidence.includes(id)),"Missing matching current semantic review "+c.id);
      if(l.session.mode==="DEEP" && r.method==="self") notes.push(c.id+" lacks separate review");
      if(c.type==="calculated" && c.state==="SUPPORTED")
        need(l.calculations.some(k=>k.claim===c.id),"Missing supporting calculation");
    }
    for(const c of l.calculations){
      const claim=resolve(claims,c.claim);
      for(const input of c.inputs) {
        const e=resolve(evidence,input.evidence);
        need(claim.support.includes(e.id) && containsValue(e.text,input.value),"Untraced calculation input");
      }
      if(c.op==="fx") need(resolve(evidence,c.inputs[1]?.evidence).text.includes(c.rate_date),"Untraced FX date");
      need(calculate(c)===c.result,"Calculation mismatch "+c.id);
      if(claim.type==="calculated" && claim.state==="SUPPORTED")
        need(containsValue(claim.text,c.result),"Calculated claim lacks declared numerical result");
    }
    result.mechanical=notes.length?"DEGRADED":"PASS";
  } catch(error){issues.push(error.message);}
  return result;
}

// Plain text output. JSON string quoting keeps untrusted multi-line text within field boundaries.
const quote=s=>JSON.stringify(s).replace(/[\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,c=>"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"));
export function report(l,r){
  need(r.mechanical==="PASS","Strict export requires PASS");
  const lines=["VERITAS | mechanical PASS", "Question "+quote(l.session.question),"As of "+l.session.as_of,"Ledger SHA-256 "+r.ledger_sha256];
  for(const c of l.claims){
    lines.push("",c.id+" ["+c.state+"; "+c.type+"] "+quote(c.text));
    for(const [label,refs] of [["Support",c.support],["Contrary",c.against]]) if(refs.length)lines.push(label+" "+refs.join(", "));
    if(c.time)lines.push("Applies "+quote(c.time));
    for(const a of c.assumptions)lines.push("Assumption "+quote(a));
    for(const s of c.limitations)lines.push("Qualification "+quote(s));
    for(const n of l.calculations.filter(k=>k.claim===c.id))
      lines.push("Calculation "+quote(n.op)+" "+n.inputs.map(i=>quote(i.value+" "+i.unit)+" ["+i.evidence+"]").join(", ")+" = "+quote(n.result+" "+n.unit));
    for(const k of l.contradictions.filter(k=>k.claim===c.id))
      lines.push("Contradiction "+k.evidence.join(", ")+" ["+k.disposition+"] "+quote(k.reason));
    const review=l.reviews.filter(e=>e.claim===c.id).at(-1);
    if(review)lines.push("Review "+review.method+" "+quote(review.reason));
  }
  lines.push("","Passages");
  for(const e of l.evidence)lines.push(e.id+" ["+e.source+"] "+quote(e.text));
  lines.push("","Sources");
  for(const s of l.sources){
    lines.push(s.id+" "+quote(s.title)+" "+quote(s.ref)+" ["+s.status+"]");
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
  return {question:l.session.question,as_of:l.session.as_of,mode:l.session.mode,allowed_sources:l.session.allowed_sources,
    review_digest:reviewDigest(l),sources:l.sources.map(({assessment,...source})=>source),
    evidence:l.evidence,calculations:l.calculations,
    claims:l.claims.map(({id,text,time,assumptions,support,against})=>({id,text,time,assumptions,candidates:[...support,...against].sort()}))};
}
