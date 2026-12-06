import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {assess,agentReportText} from "../qualification/native/trace.mjs";
import {strictWriteRules,reviewerPermissions} from "../qualification/native/permissions.mjs";
test("standalone reviewer can resolve its declared Read tool while file access is denied",()=>{
  const brief=fs.readFileSync(new URL("../plugins/veritas-research/agents/evidence-reviewer.md",import.meta.url),"utf8");
  assert.match(brief,/^tools: Read\s*$/m);
  const args=reviewerPermissions("veritas-research:evidence-reviewer");
  assert.deepEqual(args[args.indexOf("--tools")+1].split(","),["Agent","Read"]);
  assert.ok(!args.slice(args.indexOf("--disallowedTools")+1).includes("Read"));
  const {permissions}=JSON.parse(args[args.indexOf("--settings")+1]);
  assert.equal(permissions.blockReadsOutsideWorkingDirectories,true);
  assert.deepEqual(permissions.deny,["Read(./**)","Read(//**)"]);
});
test("strict writes use exact Edit rules for outputs and only supplied capture names",()=>{
  assert.deepEqual(strictWriteRules([{file:"S1.txt"}]),["Edit(./ledger.json)","Edit(./draft.json)","Edit(./answer.txt)","Edit(./captures/S1.txt)"]);
});
test("a successful text response with missing strict artifacts is not strict delivery",t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"strict-missing-"));t.after(()=>fs.rmdirSync(dir));
  const events=[{type:"system",subtype:"init",skills:[]},{type:"assistant",message:{role:"assistant",content:[{type:"text",text:"Fallback"}]}},
    {type:"result",subtype:"success",result:"Fallback"}];
  const r=assess(events,{mode:"AUDIT",sources:[]},dir,{},0);
  assert.equal(r.model_response_completed,true);assert.equal(r.stages.delivered_answer,false);assert.equal(r.result,"FAILED");
});
test("parse an indented native hand-back body and reject an unindented appended verdict",()=>{
  const prefix="[Subagent hand-back] Notice. The report follows:\n";
  assert.deepEqual(JSON.parse(agentReportText(prefix+'  {\n    "judgments":[]\n  }')),{judgments:[]});
  const mixed=prefix+'  {}\n{"judgments":[]}';assert.equal(agentReportText(mixed),mixed);
});
