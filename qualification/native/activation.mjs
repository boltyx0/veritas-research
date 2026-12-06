import fs from "node:fs";
import path from "node:path";
const controls=JSON.parse(fs.readFileSync(new URL("./controls.json",import.meta.url)));
const collected=new Map();
const fingerprints=new Set();
for(const dir of process.argv.slice(2)){
  const row=JSON.parse(fs.readFileSync(path.join(dir,"outcome.json")));
  const c=controls.find(x=>x.id===row.case_id);
  if(!c || collected.has(c.id))throw Error("Use unique activation controls within a single cohort");
  if(row.started_model_process){
    const plan=JSON.parse(fs.readFileSync(path.join(dir,"plan.json")));
    fingerprints.add(JSON.stringify([plan.package_version,plan.skill_sha256,plan.reviewer_sha256,row.provider_model]));
  }
  collected.set(c.id,row);
}
if(fingerprints.size>1)throw Error("Different plugin or model revisions require separate activation cohorts");
let tp=0,fp=0,fn=0,tn=0;
const missing=[],latency=[],inputs=[],failures=[];
for(const c of controls){
  const r=collected.get(c.id);
  if(!r?.model_response_completed || !r.registered || typeof r.activation_observed!=="boolean"){missing.push(c.id);continue;}
  if(r.activation_observed){if(c.expected)tp++;else fp++;}else if(c.expected)fn++;else tn++;
  if(Number.isFinite(r.wall_ms))latency.push(r.wall_ms);
  if(Number.isFinite(r.usage?.input_tokens))inputs.push(r.usage.input_tokens);
  if(Number.isInteger(r.denied_or_failed_tools))failures.push(r.denied_or_failed_tools);
}
const ratio=(n,d)=>({numerator:n,denominator:d,value:d?n/d:null});
console.log(JSON.stringify({planned:controls.length,observed:tp+fp+fn+tn,missing,precision:ratio(tp,tp+fp),recall:ratio(tp,tp+fn),
  tn,fp,fn,tp,wall_ms:latency,input_tokens:inputs,failed_tool_counts:failures},null,2));
