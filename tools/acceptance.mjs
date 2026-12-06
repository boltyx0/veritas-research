// Local acceptance evidence. No model-backed run or public distribution.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
const root=fileURLToPath(new URL("../",import.meta.url));
const report={at:new Date().toISOString(),platform:process.platform,os_release:os.release(),node:process.version,steps:[]};
function run(label,args,project){
  const start=performance.now();
  const p=spawnSync(process.execPath,args,{cwd:root,encoding:"utf8",timeout:120000,maxBuffer:8*1024*1024});
  let details;
  try{details=project(p.stdout??"");}catch{details={error:"Could not parse command output",tail:(p.stdout??"").slice(-2000)};}
  report.steps.push({label,command:["node",...args],exit:p.status,latency_ms:Math.round(performance.now()-start),details});
  if(p.status!==0){process.exitCode=1;report.steps.at(-1).error=(p.stderr??"").slice(-2000);}
}
run("packaging checks",["tools/check.mjs"],s=>s.trim());
run("regressions and corpus",["--test","--test-reporter=tap","tests/*.test.mjs","evals/data/integrity.test.mjs"],output=>{
  const lines=output.split(/\r?\n/);
  const failures=[];
  for(let i=0;i<lines.length;i++){
    if(!lines[i].startsWith("not ok "))continue;
    const detail=[lines[i]];
    for(let j=i+1;j<lines.length && /^\s/.test(lines[j]);j++)detail.push(lines[j]);
    failures.push(detail.join("\n"));
  }
  return {tail:lines.filter(l=>/^# (tests|suites|pass|fail|cancelled|skipped|duration_ms) /.test(l)),failures};
});
run("integrity controls",["benchmarks/integrity.mjs"],s=>{
  const r=JSON.parse(s);return {revision:r.revision,arms:Object.fromEntries(Object.entries(r.results).map(([k,v])=>[k,{matched:v.matched,cases:v.cases,ms:v.elapsed_ms}]))};
});
run("native lifecycle",["tools/install-smoke.mjs"],s=>{
  const r=JSON.parse(s);return r.steps.map(v=>v.args?{args:v.args.map(a=>path.isAbsolute(a)?path.relative(root,a)||".":a),exit:v.exit,ok:v.ok,ms:v.ms,
    summary:v.args[0]==="--version"?v.output.trim():v.output.split(/\r?\n/).filter(l=>l.includes("latest version") || l.includes("Validation passed") || l.includes("Skills (") || l.includes("Agents (")).join(" ")}:v);
});
run("session discovery",["tools/discovery.mjs"],JSON.parse);
run("held-out plan only",["evals/run.mjs","--arm","A,B,D,E,F","--split","heldout"],s=>{
  const p=JSON.parse(s);return {cases:p.cases,arms:p.arms,capacity:p.requested_capacity_usd,prompt_revision:p.prompt_revision};
});
const inputFiles=fs.readdirSync(path.join(root,"plugins/veritas-research/skills/research/scripts"));
report.validator_files=Object.fromEntries(inputFiles.map(f=>[f,createHash("sha256").update(fs.readFileSync(path.join(root,"plugins/veritas-research/skills/research/scripts",f))).digest("hex")]));
console.log(JSON.stringify(report,null,2));
