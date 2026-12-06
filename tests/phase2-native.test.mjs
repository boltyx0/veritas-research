import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {assess} from "../qualification/native/trace.mjs";
import {verify,packet,reviewDigest} from "../plugins/veritas-research/skills/research/scripts/verify.mjs";
import {answer,coverage} from "../plugins/veritas-research/skills/research/scripts/coverage.mjs";
const skillName="veritas-research:research",examples=fileURLToPath(new URL("../plugins/veritas-research/skills/research/examples/",import.meta.url));
const init={type:"system",subtype:"init",skills:[skillName],model:"test-double"};
const end={type:"result",subtype:"success",is_error:false,result:"answer.txt"};
const text={type:"assistant",message:{role:"assistant",content:[{type:"text",text:"answer.txt"}]}};
function pair(id,name,input,result){
  return [{type:"assistant",message:{role:"assistant",content:[{type:"tool_use",id,name,input}]}},
    {type:"user",message:{content:[{type:"tool_result",tool_use_id:id,content:result}]}}];
}
const activation=pair("skill","Skill",{skill:skillName},"Loaded");
test("mere registration, user instruction or self-reported stages cannot satisfy the native lifecycle",()=>{
  const task={mode:"QUICK",sources:[{file:"one.txt",text:"A dated notice."}]};
  const forged=assess([init,text,{...end,result:"I read everything and executed the skill."}],task,".",{},0);
  assert.equal(forged.result,"FAILED");assert.equal(forged.stages.source_reads,false);assert.equal(forged.stages.skill_execution,false);
  const genuine=[init,...activation,...pair("read","Read",{file_path:"inputs/one.txt"},"1\tA dated notice."),text,end];
  assert.equal(assess(genuine,task,".",{},0).result,"VERIFIED");
  assert.equal(assess(genuine,task,".",{},1).result,"BLOCKED");
});
test("missing, failed and matched Skill tool results remain distinguishable",()=>{
  const task={control:true,expected:false};
  assert.equal(assess([init,text,end],task,".",{},0).activation_observed,false);
  assert.equal(assess([init,...activation.slice(0,1),text,end],task,".",{},0).activation_observed,null);
  const failed=structuredClone(activation);failed[1].message.content[0].is_error=true;
  assert.equal(assess([init,...failed,text,end],task,".",{},0).activation_observed,null);
  assert.equal(assess([init,...activation,text,end],task,".",{},0).activation_observed,true);
});
test("strict trace adapter joins actual fixture bytes, command outputs and event order",t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-trace-test-"));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const captures=path.join(dir,"captures");fs.mkdirSync(captures);
  const src=fs.readFileSync(path.join(examples,"survey.txt"),"utf8");
  fs.writeFileSync(path.join(captures,"survey.txt"),src);
  const raw=fs.readFileSync(path.join(examples,"ledger.json"),"utf8"),l=JSON.parse(raw);
  fs.writeFileSync(path.join(dir,"ledger.json"),raw);
  const r=verify(l,captures),render=answer(l,r);fs.writeFileSync(path.join(dir,"answer.txt"),render);
  const cmds={check:"exact check",answer:"exact answer",coverage:"exact coverage"};
  const e=[init,...activation,...pair("read","Read",{file_path:"inputs/survey.txt"},src),
    ...pair("capture","Write",{file_path:"captures/survey.txt",content:src},"saved"),
    ...pair("ledger","Write",{file_path:"ledger.json",content:raw},"saved"),
    ...pair("validate","Bash",{command:cmds.check},JSON.stringify(r)),...pair("render","Bash",{command:cmds.answer},render),
    ...pair("file","Write",{file_path:"answer.txt",content:render},"saved"),
    ...pair("validate-final","Bash",{command:cmds.coverage},JSON.stringify(coverage(l,r,render))),text,end];
  const task={mode:"SOURCE-ONLY",sources:[{file:"survey.txt",text:src}]};
  assert.equal(assess(e,task,dir,cmds,0).result,"VERIFIED");
  const fake=e.filter(x=>!x.message?.content?.some(b=>b.id==="render" || b.tool_use_id==="render"));
  assert.equal(assess(fake,task,dir,cmds,0).result,"FAILED");
  fs.appendFileSync(path.join(dir,"answer.txt"),"extra assertion");
  assert.equal(assess(e,task,dir,cmds,0).stages.final_coverage,false);
});
test("a review assertion alone cannot satisfy DEEP; require named tool, complete packet and per-claim decisions",t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-review-trace-"));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const captures=path.join(dir,"captures");fs.mkdirSync(captures);
  const src=fs.readFileSync(path.join(examples,"survey.txt"),"utf8");fs.writeFileSync(path.join(captures,"survey.txt"),src);
  const draft=JSON.parse(fs.readFileSync(path.join(examples,"ledger.json")));draft.session.mode="DEEP";
  const prior=draft.reviews[0];draft.reviews=[];
  const final=structuredClone(draft);final.reviews.push({...prior,review_digest:reviewDigest(final),method:"separate"});
  const save=(file,obj)=>{const bytes=JSON.stringify(obj);fs.writeFileSync(path.join(dir,file),bytes);return bytes;};
  const draftText=save("draft.json",draft),finalText=save("ledger.json",final);
  const verified=verify(final,captures),out=answer(final,verified);fs.writeFileSync(path.join(dir,"answer.txt"),out);
  const cmd={draftPacket:"packet draft",check:"check",answer:"answer",coverage:"coverage"};
  const p=packet(draft),review={judgments:[{claim:"C1",decision:"keep",reason:"The sample is scoped to the panel."}]};
  const events=[init,...activation,...pair("read","Read",{file_path:"inputs/survey.txt"},src),
    ...pair("capture","Write",{file_path:"captures/survey.txt",content:src},"saved"),
    ...pair("draft","Write",{file_path:"draft.json",content:draftText},"saved"),...pair("pkt","Bash",{command:cmd.draftPacket},JSON.stringify(p)),
    ...pair("rev","Agent",{subagent_type:"veritas-research:evidence-reviewer",prompt:JSON.stringify({packet:p})},JSON.stringify(review)),
    ...pair("ledger","Write",{file_path:"ledger.json",content:finalText},"saved"),...pair("check","Bash",{command:cmd.check},JSON.stringify(verified)),
    ...pair("render","Bash",{command:cmd.answer},out),...pair("answer","Write",{file_path:"answer.txt",content:out},"saved"),
    ...pair("cov","Bash",{command:cmd.coverage},JSON.stringify(coverage(final,verified,out))),text,end];
  const task={mode:"DEEP",sources:[{file:"survey.txt",text:src}]};
  assert.equal(assess(events,task,dir,cmd,0).result,"VERIFIED");
  const contrary=structuredClone(events);
  contrary.find(e=>e.message?.content?.[0]?.tool_use_id==="rev").message.content[0].content=JSON.stringify({judgments:[{claim:"C1",decision:"revise",reason:"Wrong unit."}]});
  assert.equal(assess(contrary,task,dir,cmd,0).stages.reconciliation_trace,false);
  const claimOnly=structuredClone(events);
  claimOnly.find(e=>e.message?.content?.[0]?.id==="rev").message.content[0].input.prompt=p.review_digest;
  assert.equal(assess(claimOnly,task,dir,cmd,0).stages.separate_reviewer_invoked,false);
});
