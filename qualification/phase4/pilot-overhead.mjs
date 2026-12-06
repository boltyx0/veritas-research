// Compare the single matched development task, after the standard scorer validates the cohort.
import path from "node:path";
import fs from "node:fs";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
const dir=path.resolve(process.argv[2]);
const scorer=fileURLToPath(new URL("../../evals/score.mjs",import.meta.url));
const score=JSON.parse(execFileSync(process.execPath,[scorer,"score",dir],{encoding:"utf8"}));
const plan=JSON.parse(fs.readFileSync(path.join(dir,"plan.json")));
if(plan.cases!==1 || plan.repeat!==1 || plan.case_ids[0]!=="loom-01" || plan.split!=="dev")throw Error("Expected the matched development pilot");
const rows={};
const metrics=["input_tokens","cache_creation_input_tokens","cache_read_input_tokens","output_tokens"];
for(const arm of ["A","B","D","E","F"]){
  const file=path.join(dir,"loom-01_"+arm+"_0.json");if(!fs.existsSync(file))continue;
  const r=JSON.parse(fs.readFileSync(file));
  if(r.status!=="OK" || !r.calls.length || r.calls.some(c=>!c.ok || Object.keys(c.model_usage??{}).length!==1 || !c.model_usage[plan.model]))continue;
  rows[arm]={wall_ms:r.latency_ms,calls:r.calls.length};
  for(const key of metrics){
    const values=r.calls.map(c=>c.usage?.[key]);
    rows[arm][key]=values.every(v=>Number.isSafeInteger(v)&&v>=0)?values.reduce((a,b)=>a+b,0):null;
  }
}
const deltas={};
for(const [a,b] of [["D","A"],["B","A"],["D","B"],["E","D"],["F","E"],["E","A"]]){
  const pair=rows[a]&&rows[b];
  deltas[a+"-"+b]=pair?Object.fromEntries(["wall_ms",...metrics].map(k=>[k,Number.isFinite(rows[a][k])&&Number.isFinite(rows[b][k])?rows[a][k]-rows[b][k]:null])):null;
}
console.log(JSON.stringify({cohort:plan.run_id,model:plan.model,planned:score.planned_trials,recorded:score.recorded_trials,rows,deltas,
  quality:score.paired_short_answer,interpretation:"Single matched task; no precision estimate. Blind review is still required for usefulness and semantic support."},null,2));
