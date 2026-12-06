// Offline replay of a single fixed incident. Never execute a command supplied by a trace.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {randomUUID} from "node:crypto";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {observe,assess} from "../native/trace.mjs";
import {sha,canonical} from "../../plugins/veritas-research/skills/research/scripts/io.mjs";
const repo=fileURLToPath(new URL("../../",import.meta.url));
const processId="ced31cd9-3d7b-4fac-84f3-b1a74e3ab5be",id="62ef21d2-f50d-4ebc-bcc5-304bcbc971c9";
const incident=path.join(repo,".runs/observed",processId),native=path.join(incident,".runs/native",id);
const read=f=>JSON.parse(fs.readFileSync(f,"utf8"));
const plan=read(path.join(native,"plan.json")),outcome=read(path.join(native,"outcome.json"));
const events=fs.readFileSync(path.join(native,"stream.jsonl"),"utf8").trim().split("\n").map(JSON.parse);
const {pairs,init,result,pending,invalid}=observe(events);
assert.deepEqual([...pending,...invalid],[]);
const root=path.join(repo,".runs/replay",randomUUID()),work=path.join(root,"observed",processId,".runs/native",id,"task with spaces");
fs.mkdirSync(path.join(work,"captures"),{recursive:true});
const save=(name,v)=>fs.writeFileSync(path.join(root,name),JSON.stringify(v,null,2)+"\n",{flag:"wx"});
const cli=path.join(repo,"plugins/veritas-research/skills/research/scripts/veritas.mjs");
for(const [name,hash] of Object.entries(plan.runtime_hashes))assert.equal(sha(fs.readFileSync(path.join(path.dirname(cli),name))),hash);
const operations={draftPacket:["packet","draft.json"],packet:["packet","ledger.json"],check:["check","ledger.json","captures"],answer:["answer","ledger.json","captures"],coverage:["coverage","ledger.json","captures","answer.txt"]};
const historical={};
function manifest(dir){
  for(const item of fs.readdirSync(dir,{withFileTypes:true})){
    const f=path.join(dir,item.name);
    if(item.isDirectory())manifest(f);else historical[path.relative(incident,f).replaceAll("\\","/")]=sha(fs.readFileSync(f));
  }
}
manifest(incident);save("original-sha256.json",historical);
const task=read(path.join(repo,"qualification/native/cases.json")).find(x=>x.id==="standard-product");
const original=path.join(native,"artifacts"),ledger=read(path.join(original,"ledger.json"));
assert.equal(sha(canonical(ledger)),outcome.ledger_sha256);
assert.equal(sha(fs.readFileSync(path.join(original,"answer.txt"))),outcome.answer_sha256);
for(const f of task.sources)assert.equal(sha(fs.readFileSync(path.join(original,"captures",f.file))),sha(f.text));
const timeline=[],calls=pairs.sort((a,b)=>a.seq-b.seq);
for(const [index,p] of calls.entries()){
  const ret=events[p.end],structured=ret.tool_use_result;
  const row={call:index+1,id:p.id,tool:p.name,started:events[p.seq].timestamp??null,returned:ret.timestamp??null,
    request_line:p.seq+1,response_line:p.end+1,ok:p.ok,args:p.input,permission:ret.tool_result_meta??null,
    result:p.text,structured_result:structured??null,input_bytes:Buffer.byteLength(JSON.stringify(p.input)),display_result_bytes:Buffer.byteLength(p.text)};
  if(p.name==="Write" && p.ok){
    const rel=path.win32.relative(init.cwd,p.input.file_path).replaceAll("\\","/");
    assert(["draft.json","ledger.json","answer.txt","captures/S1.txt","captures/S2.txt"].includes(rel));
    fs.writeFileSync(path.join(work,rel),p.input.content);
  }
  const op=Object.keys(operations).find(k=>p.name==="Bash" && p.input.command===plan.commands[k]);
  if(op){
    const replay=spawnSync(process.execPath,[cli,...operations[op]],{cwd:work,encoding:"utf8"});
    assert.ifError(replay.error);assert.equal(replay.status,p.ok?0:2);
    const payload=(replay.stdout||replay.stderr).trimEnd();
    if(p.ok)assert.equal(payload,structured.stdout);
    else assert.ok(p.text.includes(payload));
    row.replay={argv:operations[op],exit:replay.status,stdout:replay.stdout,stderr:replay.stderr};
  }
  timeline.push(row);
}
assert.equal(calls.length,45);assert.equal(calls.filter(p=>!p.ok).length,16);
for(const name of ["ledger.json","draft.json","answer.txt","captures/S1.txt","captures/S2.txt"])
  assert.deepEqual(fs.readFileSync(path.join(work,name)),fs.readFileSync(path.join(original,name)));
const emitted=fs.readFileSync(path.join(work,"answer.txt"),"utf8");
assert.equal(result.result+"\n",emitted);
fs.writeFileSync(path.join(work,"delivered.txt"),result.result);
const delivery=spawnSync(process.execPath,[cli,"coverage","ledger.json","captures","delivered.txt"],{cwd:work,encoding:"utf8"});
assert.equal(delivery.status,2);
save("timeline.json",timeline);
// Only rebase host-generated file addresses for assessing the immutable trace against its copies.
const rebased=structuredClone(events);
for(const e of rebased)for(const b of Array.isArray(e.message?.content)?e.message.content:[]){
  if(b.type==="tool_use" && b.input.file_path)b.input.file_path=path.win32.relative(init.cwd,b.input.file_path).replaceAll("\\","/");
}
const reassessed=assess(rebased,task,work,plan.commands,outcome.exit);
assert.equal(reassessed.stages.mechanical_verification,true);
assert.equal(reassessed.stages.final_coverage,true);
assert.equal(reassessed.stages.delivered_answer,false);
save("replay.json",{native:id,observed_exit:read(path.join(incident,"runner-exit.json")),original:outcome,
  reassessed_stages:reassessed.stages,
  calls:calls.length,failed:calls.filter(p=>!p.ok).length,replayed_commands:timeline.filter(p=>p.replay).length,
  final_check:JSON.parse(timeline[41].replay.stdout),file_coverage:JSON.parse(timeline[44].replay.stdout),chat_coverage:JSON.parse(delivery.stdout),
  output_file_sha256:sha(emitted),delivered_sha256:sha(result.result),original_runtime_hashes_checked:Object.keys(plan.runtime_hashes)});
const reference=path.join(root,"reference observed",".runs/native",id,"task");
fs.mkdirSync(path.join(reference,"captures"),{recursive:true});
for(const f of task.sources)fs.writeFileSync(path.join(reference,"captures",f.file),f.text,{flag:"wx"});
fs.copyFileSync(path.join(repo,"qualification/receipts",id+"-strict","reference-ledger.json"),path.join(reference,"ledger.json"));
const helper=path.join(repo,"qualification/native/strict-task.mjs");
function referenceRun(name,script,args){
  const p=spawnSync(process.execPath,[script,...args],{cwd:reference,encoding:"utf8",timeout:10000});
  assert.ifError(p.error);assert.equal(p.status,0,p.stderr);
  const data=JSON.parse(p.stdout);save("reference-"+name+".json",data);return data;
}
const digest=referenceRun("digest",helper,["digest",path.dirname(cli)]);
const ref=read(path.join(reference,"ledger.json"));
assert(ref.reviews.every(r=>r.review_digest===digest.review_digest));
const check=referenceRun("check",cli,operations.check);
const finished=referenceRun("finish",helper,["finish",path.dirname(cli)]);
const cov=referenceRun("coverage",cli,operations.coverage);
assert.equal(check.quotes_checked,2);assert.equal(cov.format,"answer");
assert.equal(finished.answer_sha256,sha(fs.readFileSync(path.join(reference,"answer.txt"))));
assert.deepEqual(ref.claims.map(c=>c.support),[["E2"],["E2"],["E1"]]);
fs.copyFileSync(path.join(reference,"answer.txt"),path.join(root,"reference-answer.txt"));
console.log(root);
