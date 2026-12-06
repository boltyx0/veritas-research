import {sha} from "./io.mjs";
import {packet,report,requireCurrentPass} from "./verify.mjs";

const field = text => JSON.stringify(text).slice(1,-1).replace(/[\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g,
  ch=>"\\u"+ch.charCodeAt(0).toString(16).padStart(4,"0"));

function claimBlock(c) {
  const lines=[c.id+" ["+c.state+", "+c.type+"] "+field(c.text)];
  if(c.support.length)lines.push("Evidence "+c.support.join(", "));
  if(c.against.length)lines.push("Contrary evidence "+c.against.join(", "));
  if(c.time)lines.push("Applies to "+field(c.time));
  for(const a of c.assumptions)lines.push("Assumption — "+field(a));
  for(const a of c.limitations)lines.push("Qualification — "+field(a));
  return lines.join("\n");
}
export function answer(l,receipt) {
  requireCurrentPass(l,receipt);
  const lines=["Findings as of "+l.session.as_of,...l.claims.map(claimBlock)];
  for(const a of l.session.assumptions)lines.push("Session assumption — "+field(a));
  for(const a of l.session.limitations)lines.push("Session limitation — "+field(a));
  const sources=new Map(l.sources.map(s=>[s.id,s]));
  const evidence=new Map(l.evidence.map(e=>[e.id,e]));
  for(const id of new Set(l.claims.flatMap(c=>[...c.support,...c.against]))){
    const e=evidence.get(id),s=sources.get(e.source);
    lines.push(id+" ["+s.id+"] "+field(s.title??s.ref)+" — "+field(s.ref)+(s.access?" — "+field(s.access):""));
  }
  lines.push("Claim assessments are reviewer judgments recorded in the ledger.");
  return lines.join("\n\n")+"\n";
}
export function coverage(l,receipt,submitted) {
  const formats={answer:answer(l,receipt),export:report(l,receipt)};
  const match=Object.keys(formats).find(k=>formats[k]===submitted)??null;
  return {boundary:match?"EXACT_VALIDATED_OUTPUT":"OUTSIDE_VALIDATED_OUTPUT",format:match,
    ledger_sha256:receipt.ledger_sha256,answer_sha256:sha(submitted),
    expected_sha256:Object.fromEntries(Object.entries(formats).map(([k,v])=>[k,sha(v)])),
    semantic_entailment:"not measured",claims_in_ledger:l.claims.map(c=>c.id)};
}
export function coveragePacket(l,receipt,submitted){
  const audit=coverage(l,receipt,submitted);
  const segments=submitted.split(/\r\n|\r|\n/).map((text,i)=>({id:"L"+(i+1),text})).filter(v=>v.text.trim());
  if(!segments.length || segments.length>4096)throw Error("Expected 1–4096 nonblank answer lines");
  return {...audit,segments,ledger_packet:packet(l)};
}
// These checks validate examiner annotations. Someone must still read the full answer for missed assertions.
export function recordReview(p,review){
  if(review.answer_sha256!==p.answer_sha256 || review.ledger_sha256!==p.ledger_sha256)throw Error("Stale coverage review");
  if(typeof review.reviewer!=="string" || !review.reviewer.trim() || !Array.isArray(review.lines))throw Error("Malformed coverage review");
  const segments=new Map(p.segments.map(s=>[s.id,s.text])),claims=new Map(p.ledger_packet.claims.map(c=>[c.id,c]));
  const seen=new Set(),contested=[];
  for(const line of review.lines){
    if(!segments.has(line.id) || seen.has(line.id) || !Array.isArray(line.assertions))throw Error("Invalid or duplicate answer segment");
    seen.add(line.id);
    if(!line.assertions.length && !(typeof line.nonmaterial_reason==="string" && line.nonmaterial_reason.trim()))throw Error("Unassessed answer segment");
    for(const a of line.assertions){
      if(!a || typeof a.quote!=="string" || !a.quote.trim() || !segments.get(line.id).includes(a.quote) ||
        !["mapped","unrecorded","mismatch"].includes(a.judgment) || typeof a.reason!=="string" || !a.reason.trim())throw Error("Invalid assertion annotation");
      if(a.judgment==="mapped"){
        const c=claims.get(a.claim);
        if(!c || !Array.isArray(a.evidence) || (c.candidates.length && !a.evidence.length) ||
          a.evidence.some(id=>!c.candidates.includes(id)))throw Error("Invalid claim or evidence mapping");
      }else contested.push({line:line.id,quote:a.quote,judgment:a.judgment});
    }
  }
  if(seen.size!==segments.size)throw Error("Coverage review omits answer segments");
  return {boundary:p.boundary,ledger_sha256:p.ledger_sha256,answer_sha256:p.answer_sha256,
    reviewer_declared:review.reviewer,reviewer_authenticated:false,lines_assessed:seen.size,contested,
    semantic_assessment:contested.length?"RECONCILIATION_REQUESTED":"REVIEWER_REPORTED_COVERAGE"};
}
