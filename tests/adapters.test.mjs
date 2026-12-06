import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {repo,skill,inspectAnswer} from "../evals/protocol.mjs";
import {boundedRead} from "../plugins/veritas-research/skills/research/scripts/io.mjs";
const run=(file,...args)=>spawnSync(process.execPath,[file,...args],{encoding:"utf8"});
test("SimpleQA local adapter handles quoted CSV and isolates answer key",t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-csv-"));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const csv=path.join(dir,"fixture.csv"),out=path.join(dir,"pack"),runner=path.join(repo,"evals/simpleqa.mjs");
  fs.writeFileSync(csv,'metadata,problem,answer\r\n"ignored","Line one,\nline two?","A ""word"""\r\n');
  assert.equal(run(runner,"prepare",csv,"1",out).status,0);
  const q=JSON.parse(fs.readFileSync(path.join(out,"public.json")))[0];
  assert.equal(q.answer,undefined);assert.equal(q.question,"Line one,\nline two?");
  const answers=path.join(dir,"answers.json");fs.writeFileSync(answers,JSON.stringify([{id:q.id,answer:'A "word"',abstain:false}]));
  assert.equal(JSON.parse(run(runner,"score",path.join(out,"examiner.json"),answers).stdout).correct,1);
});
test("real CLI creates an empty ephemeral session and locates an exact excerpt",t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-locate-"));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const cli=path.join(skill,"scripts/veritas.mjs");
  const init=JSON.parse(run(cli,"init","offline","What was reported?").stdout);
  assert.equal(init.session.retention,"ephemeral");assert.equal(init.session.mode,"OFFLINE");assert.deepEqual(init.reviews,[]);
  const f=path.join(dir,"capture.txt"),q=path.join(dir,"quote.txt");
  fs.writeFileSync(f,"😀\nUnique");fs.writeFileSync(q,"Unique");
  const found=JSON.parse(run(cli,"locate",f,q).stdout);
  assert.equal(found.start,2);assert.equal(found.end,8);assert.equal(found.line,2);
  fs.writeFileSync(f,"Unique and Unique");assert.equal(run(cli,"locate",f,q).status,2);
});
test("remote filesystem syntax is rejected before performing IO",()=>{
  assert.throws(()=>boundedRead("//invalid.example/file"),/local filesystem/);
  assert.throws(()=>boundedRead("\\\\invalid.example\\file"),/local filesystem/);
});
test("frozen adapter rejects wrong arithmetic even when a submitted quote matches",()=>{
  const c={sources:["loom-fare"]};
  const a={answer:"2",abstain:false,findings:[{text:"Result 2",citations:[{source:"loom-fare",quote:"valid for 75 minutes"}],calculation:{
    op:"sum",inputs:[{value:"75",unit:"minutes",source:"loom-fare"}],result:"2",places:0,unit:"minutes",rate_date:null}}]};
  assert.ok(inspectAnswer(a,c).some(e=>e.includes("calculation")));
});
test("live packet contains only the task and cutoff, malformed dates fail",()=>{
  const r=path.join(repo,"evals/live-packet.mjs");
  assert.deepEqual(Object.keys(JSON.parse(run(r,"live-2","2026-12-06T06:00:00Z").stdout)),["question","cutoff_utc"]);
  assert.notEqual(run(r,"live-2","2026-02-30T00:00:00Z").status,0);
});
