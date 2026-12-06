// Replay the frozen owner-side QUICK run. Semantic annotations are separate.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {assess,observe} from "../native/trace.mjs";
const sha=b=>createHash("sha256").update(b).digest("hex");
const uuid="da2fad74-ab60-4681-8fe4-424996277e87";
const dir=path.resolve(".runs/native",uuid);
const bytes=n=>fs.readFileSync(path.join(dir,n));
const json=n=>JSON.parse(bytes(n));
const receipt=json("outcome.json"),plan=json("plan.json"),diag=json("diagnostics.json");
const standalone=JSON.parse(fs.readFileSync(".runs/native/dcb2d3bb-f424-4b44-8e74-2527fedbf33c/diagnostics.json"));
const events=bytes("stream.jsonl").toString("utf8").trimEnd().split("\n").map(JSON.parse);
const {pairs,init,result}=observe(events);
const task=JSON.parse(fs.readFileSync("qualification/native/cases.json")).find(x=>x.id==="quick-date");
assert.equal(plan.id,task.id);
assert.equal(receipt.case_id,task.id);
assert.equal(plan.package_version,"0.2.0-rc.1");
const replay=assess(events,task,init.cwd,plan.commands,receipt.exit,receipt.process_failure===null);
for(const [field,value] of Object.entries(replay))assert.deepEqual(value,receipt[field],field);
assert.equal(replay.result,"VERIFIED");
assert.deepEqual(pairs.map(p=>[p.name,p.ok]),[["Skill",true],["Read",true]]);
assert.equal(pairs[0].input.skill,"veritas-research:research");
assert.match(pairs[0].input.args,/QUICK/);
assert.equal(sha(task.sources[0].text),plan.source_hashes[0][1]);
const lines=pairs[1].text.split("\n").map((line,i)=>{
  assert.ok(line.startsWith((i+1)+"\t"));return line.slice(line.indexOf("\t")+1);
});
assert.equal(lines.join("\n"),task.sources[0].text);
const answer=result.result;
assert.equal(events.filter(e=>e.type==="assistant").at(-1).message.content.find(x=>x.type==="text").text,answer);
const quotes=[...answer.matchAll(/\*"([^"\n]+)"\*/g)].map(m=>m[1]);
assert.deepEqual(quotes,["An earlier bulletin gave 12 March. The confirmed opening date is 19 March 2031."]);
assert.ok(lines[0].includes(quotes[0]) && answer.includes("(`inputs/S1.txt:1`)"));
const files=Object.fromEntries(fs.readdirSync(dir,{withFileTypes:true}).filter(x=>x.isFile()).map(x=>[x.name,sha(bytes(x.name))]));
const base="plugins/veritas-research/";
const frozen=JSON.parse(fs.readFileSync("qualification/receipts/phase3-2026-12-06/candidate-freeze.json")).files;
for(const [p,h] of Object.entries(plan.runtime_hashes))assert.equal(h,frozen[base+"skills/research/scripts/"+p]);
assert.equal(plan.skill_sha256,frozen[base+"skills/research/SKILL.md"]);
assert.equal(plan.reviewer_sha256,frozen[base+"agents/evidence-reviewer.md"]);
console.log(JSON.stringify({uuid,version:plan.package_version,hashes:files,stored_artifacts:fs.readdirSync(path.join(dir,"artifacts")),execution:replay,
  paired_tools:pairs.map(p=>({name:p.name,id:p.id,call_line:p.seq+1,result_line:p.end+1})),
  source_line:lines[0],quote:quotes[0],source_sha256:sha(task.sources[0].text),answer,answer_sha256:sha(answer),
  standalone_diagnostic_tls_ms:standalone.tls.elapsed_ms,run_preflight_tls_ms:diag.tls.elapsed_ms,
  wall_ms_from_runner:receipt.wall_ms,cli_duration_ms:result.duration_ms,cli_api_duration_ms:result.duration_api_ms,
  rate_limits:events.filter(e=>e.type==="rate_limit_event").map(e=>e.rate_limit_info),
  scope:"Owner-side artifacts cross-checked. Runner wall time is recorded by the runner, not independently timed. Semantic grading in quick-grades.json."},null,2));
