import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {researcher,cases,taskPacket,decode,inspectAnswer,repo,trialCases,verifyFixtureRevision,sources,manifest} from "../evals/protocol.mjs";
import {grade,aggregate,paired,kappa,validateReview,rubrics} from "../evals/metrics.mjs";
const c=cases[0];
test("frozen public packet whitelist and pin",()=>{
  verifyFixtureRevision();
  const p=taskPacket(c);
  assert.deepEqual(Object.keys(p),["question","sources"]);
  for(const s of p.sources)assert.deepEqual(Object.keys(s).sort(),["id","text","title"]);
  assert.deepEqual(JSON.parse(researcher("A",c).split("\n\n").at(-1)),p);
  assert.equal(trialCases("heldout","frozen","all").length,60);
  assert.equal(trialCases("heldout","trigger","all").length,65);
});
test("frozen adapter rejects unsupported citation and preserves abstention",()=>{
  const a=decode('{"answer":"","abstain":true,"findings":[{"text":"Unknown","citations":[]}]}');
  assert.deepEqual(inspectAnswer(a,c),[]);
  a.findings[0].citations.push({source:"NOPE",quote:"Invented passage"});
  assert.equal(inspectAnswer(a,c).length,1);
  assert.throws(()=>decode('{"answer":"x","abstain":true,"findings":[]}'));
});
test("scoring keeps failure, abstention, exactness and missing telemetry distinct",()=>{
  const gold={answers:["Slate"],abstain:false,activate:true,evidence:c.sources.slice(0,1)};
  const row={arm:"A",rep:0,track:"frozen",status:"OK",answer:{answer:"Slate",abstain:false,findings:[]},calls:[],latency_ms:1};
  const a=grade(row,c,gold,sources);
  const b=grade({...row,status:"FAILED"},c,gold,sources);
  const s=aggregate([a,b]);
  assert.equal(s.short_answer_or_abstention.value,.5);assert.equal(s.answer_coverage.value,.5);
  assert.equal(s.incorrect_abstention.value,0);assert.equal(s.operational.usd.n,0);
  assert.equal(s.exact_quote_occurrences.value,null);
});
test("paired interval uses family resampling and observed pairs",()=>{
  const rows=["x","y"].flatMap(id=>["E","A"].map(arm=>({id,arm,rep:0,group:id,correct:+(arm==="E")})));
  assert.deepEqual(paired(rows,"E","A").ci95,[1,1]);
  assert.equal(kappa([1,2],[1,2]).kappa,1);
  assert.equal(kappa([2],[2]).kappa,null);
  assert.throws(()=>validateReview({usefulness:6}));
});
test("blinded evaluation command round-trip on explicitly synthetic harness records",t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-score-"));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const meta={model:"test-double",cli:"unit-test",dataset:"1.0.0",prompt_revision:"test",track:"frozen"};
  fs.writeFileSync(path.join(dir,"plan.json"),JSON.stringify({...meta,arms:["A"],cases:1,case_ids:[c.id],dataset_sha256:manifest.files,repeat:1}));
  const row={...meta,id:c.id,arm:"A",rep:0,group:c.group,status:"FAILED",answer:null,calls:[],latency_ms:1};
  fs.writeFileSync(path.join(dir,"unit.json"),JSON.stringify(row));
  const run=(...args)=>spawnSync(process.execPath,[path.join(repo,"evals/score.mjs"),...args],{encoding:"utf8"});
  assert.equal(JSON.parse(run("score",dir).stdout).by_arm.A.failed_quality_trials,1);
  const blind=path.join(dir,"blind");
  assert.equal(run("blind",dir,blind).status,0);
  const sheet=JSON.parse(fs.readFileSync(path.join(blind,"review-sheet.json")));
  assert.equal(sheet.items[0].arm,undefined);
  Object.assign(sheet.items[0],{usefulness:0},Object.fromEntries(Object.keys(rubrics).map(k=>[k,[0,1]])));
  for(const id of ["one","two"])fs.writeFileSync(path.join(blind,id),JSON.stringify({...sheet,reviewer:id}));
  assert.equal(JSON.parse(run("review",blind,path.join(blind,"one"),path.join(blind,"two")).stdout).agreement_usefulness.agreement,1);
});
test("standalone user and project layouts preserve existing data and remove discovery",t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-skill-"));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  for(const parent of ["user","project"]){
    const dest=path.join(dir,parent,".claude","skills");
    const run=action=>spawnSync(process.execPath,[path.join(repo,"tools/standalone.mjs"),action,dest],{encoding:"utf8"});
    const installed=run("install");assert.equal(installed.status,0,installed.stderr);
    assert.notEqual(run("install").status,0);
    assert.ok(fs.existsSync(path.join(dest,"research","SKILL.md")));
    fs.writeFileSync(path.join(dest,"research","local-note"),"retained");
    const update=run("update");assert.equal(update.status,0,update.stderr);
    const updated=JSON.parse(update.stdout);
    assert.equal(fs.readFileSync(path.join(updated.previous,"local-note"),"utf8"),"retained");
    const removed=run("remove");assert.equal(removed.status,0,removed.stderr);
    assert.ok(!fs.existsSync(path.join(dest,"research")));
  }
});
