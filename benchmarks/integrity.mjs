import path from "node:path";
import {fileURLToPath} from "node:url";
import {performance} from "node:perf_hooks";
import {readJSON,sha,canonical} from "../plugins/veritas-research/skills/research/scripts/io.mjs";
import {verify,reviewDigest} from "../plugins/veritas-research/skills/research/scripts/verify.mjs";
import fs from "node:fs";
const root=fileURLToPath(new URL("../plugins/veritas-research/skills/research/examples/",import.meta.url));
const fixture=readJSON(path.join(root,"ledger.json"));
const cases=[];
function add(id,expected,change=()=>{},reseal=true){
  const l=structuredClone(fixture);change(l);
  if(reseal)for(const r of l.reviews)r.review_digest=reviewDigest(l);
  cases.push({id,expected,ledger:l});
}
add("original","PASS");
add("passage and source duplicate with lineage","PASS",l=>{l.sources.push({...l.sources[0],id:"S2"});l.session.allowed_sources.push("S2");});
add("disclosed unanswerable","PASS",l=>{
  Object.assign(l.claims[0],{text:"The panel's geographic coverage cannot be established.",type:"fact",state:"INSUFFICIENT_EVIDENCE",support:[],limitations:["Neither location nor sampling frame was provided."]});
  l.calculations=[];Object.assign(l.reviews[0],{state:"INSUFFICIENT_EVIDENCE",evidence:[],reason:"The fixture lacks location."});
});
for(const [field,mutate] of Object.entries({
  "claim-support":l=>l.claims[0].support=["other"],
  "claim-against":l=>l.claims[0].against=["other"],
  "passage-source":l=>l.evidence[0].source="other",
  "review-claim":l=>l.reviews[0].claim="other",
  "review-evidence":l=>l.reviews[0].evidence=["other"],
  "calculation-claim":l=>l.calculations[0].claim="other",
  "input-evidence":l=>l.calculations[0].inputs[0].evidence="other",
  "allowed-source":l=>l.session.allowed_sources=["other"]
}))add("ref/"+field,"FAIL",mutate);
for(const [id,change] of Object.entries({
  capitalization:t=>t.toUpperCase(),number:t=>t.replace("80","81"),omission:t=>t.slice(4),
  punctuation:t=>t.replace(".","!"),boundary:t=>" "+t,swap:t=>t.replace("May","April")
}))add("quote/"+id,"FAIL",l=>{l.evidence[0].text=change(l.evidence[0].text);});
add("invalid digest","FAIL",l=>l.sources[0].sha256="0".repeat(64));
add("invalid coordinate","FAIL",l=>l.evidence[0].start++);
add("unsupported result","FAIL",l=>l.calculations[0].result="26");
add("expired review","FAIL",l=>l.claims[0].text+=" Allegedly everywhere.",false);
add("uncaptured","DEGRADED",l=>{
  Object.assign(l.sources[0],{status:"snippet",capture:null,sha256:null,access:"Only a snippet was available."});
  Object.assign(l.evidence[0],{start:null,end:null,line:null,locator:null});
});
// A deliberately misinterpreted claim with a matching quote can satisfy all mechanical checks.
add("semantic boundary control","PASS",l=>{l.claims[0].text="The survey establishes a 25% rise across all households.";});
const snapshot=fs.readFileSync(path.join(root,"survey.txt"),"utf8");
const arms={
  "source-existence-only":l=>l.evidence.every(e=>l.sources.some(s=>s.id===e.source))?"PASS":"FAIL",
  "quote-substring-only":l=>l.evidence.every(e=>snapshot.includes(e.text))?"PASS":"FAIL",
  "strict-ledger":l=>verify(l,root).mechanical
};
const repetitions=12,results={};
for(const [arm,check] of Object.entries(arms)){
  const start=performance.now(),outcomes=[];
  for(const c of cases){
    let observed;
    for(let i=0;i<repetitions;i++)observed=check(c.ledger);
    outcomes.push({case:c.id,expected:c.expected,observed,correct:observed===c.expected});
  }
  const ms=performance.now()-start;
  results[arm]={matched:outcomes.filter(x=>x.correct).length,cases:cases.length,repetitions_per_case:repetitions,elapsed_ms:ms,mean_ms_per_check:ms/(cases.length*repetitions),outcomes};
}
const output={type:"deterministic integrity controls; no model outcomes",node:process.version,platform:process.platform,
  at:new Date().toISOString(),revision:sha(canonical(cases)),billed_model_calls:0,results};
console.log(JSON.stringify(output,null,2));
if(results["strict-ledger"].matched!==cases.length)process.exitCode=1;
