import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath,pathToFileURL} from "node:url";
import {assess,observe} from "../qualification/native/trace.mjs";
import {strictMonitor,limits,helper,standardCommands} from "../qualification/native/strict-limit.mjs";
const root=fileURLToPath(new URL("../",import.meta.url));
const skill=path.join(root,"plugins/veritas-research/skills/research");
const scripts=path.join(skill,"scripts"),cmd=standardCommands(path.join(scripts,"veritas.mjs"));
const reference=path.join(root,"qualification/receipts/62ef21d2-f50d-4ebc-bcc5-304bcbc971c9-strict/reference-ledger.json");
const task=JSON.parse(fs.readFileSync(path.join(root,"qualification/native/cases.json"))).find(c=>c.id==="standard-product");
function exerciseRunner(t,command,program){
  const dir=fixture(t),shim=path.join(dir,"probe.mjs"),fake=path.join(dir,"fake.cjs");
  fs.writeFileSync(fake,program);
  fs.writeFileSync(shim,`
    import cp from "node:child_process";import tls from "node:tls";import {EventEmitter} from "node:events";import {syncBuiltinESMExports} from "node:module";
    const spawn=cp.spawn, sync=cp.spawnSync;
    cp.spawn=(exe,args,opts)=>{if(exe!=="claude" || !args.includes("-p"))throw Error("Unexpected dispatch");return spawn(process.execPath,[${JSON.stringify(fake)}],opts);};
    cp.spawnSync=(exe,args,opts)=>{
      if(exe===process.execPath && args[0]===${JSON.stringify(helper)} && args[1]==="finish")return sync(exe,args,opts);
      if(exe!=="claude")throw Error("Unexpected executable");
      let stdout="";
      if(args[0]==="auth")stdout=JSON.stringify({loggedIn:true,authMethod:"claude.ai",apiProvider:"firstParty",subscriptionType:"max"});
      else if(args[0]==="--help")stdout="--restricted --tools --strict-mcp-config --permission-prompts --output-format --plugin-dir";
      else if(args[0]==="--version")stdout="fixture";
      else if(args[0]==="plugin"){if(args[1]==="list")stdout=JSON.stringify([{id:"veritas-research@"+${JSON.stringify(JSON.parse(fs.readFileSync(path.join(root,".claude-plugin/marketplace.json"))).name)},enabled:true,version:"0.2.0-rc.2",readFromFolder:${JSON.stringify(path.join(root,"plugins/veritas-research"))}}]);}
      else throw Error("Unexpected preflight verb");
      return {status:0,stdout};
    };
    tls.connect=()=>{const s=new EventEmitter();s.destroy=s.setTimeout=()=>{};process.nextTick(()=>s.emit("secureConnect"));return s;};syncBuiltinESMExports();`);
  const env={...process.env};
  for(const k of Object.keys(env))if(k.startsWith("ANTHROPIC_") || k.startsWith("CLAUDE_CODE_"))delete env[k];
  const runner=path.join(root,"qualification/native/run.mjs");
  let launch=["--import",pathToFileURL(shim).href,runner];
  if(command==="run-host"){
    const outer=path.join(dir,"observe-fixture.mjs");
    fs.writeFileSync(outer,`import cp from "node:child_process";import {syncBuiltinESMExports} from "node:module";
      const spawn=cp.spawn;cp.spawn=(exe,args,opts)=>{
        if(exe!==process.execPath || args[0]!==${JSON.stringify(runner)})throw Error("Unexpected observer child");
        return spawn(exe,["--import",${JSON.stringify(pathToFileURL(shim).href)},...args],opts);
      };syncBuiltinESMExports();`);
    launch=["--import",pathToFileURL(outer).href,path.join(root,"qualification/native/run-observed.mjs")];
  }
  const trial=spawnSync(process.execPath,[...launch,command,task.id,"--included-only"],{cwd:dir,encoding:"utf8",env,timeout:15000});
  assert.ifError(trial.error);
  const observed=path.join(dir,".runs/observed");
  const attempt=command==="run-host"?path.join(observed,fs.readdirSync(observed)[0]):dir;
  if(command==="run-host")assert.equal(JSON.parse(fs.readFileSync(path.join(attempt,"runner-exit.json"))).successful_receipt_confirmed,trial.status===0);
  const folder=path.join(attempt,".runs/native"),run=path.join(folder,fs.readdirSync(folder)[0]);
  const outcome=JSON.parse(fs.readFileSync(path.join(run,"outcome.json")));
  return {run,trial,outcome,plan:JSON.parse(fs.readFileSync(path.join(run,"plan.json")))};
}
test("the product runner terminates a real local child on persistent errors and retains partial artifacts",t=>{
  const events=[1,2].flatMap(i=>[call("b"+i,"Bash",{command:"invalid"}),ret("b"+i,"Permission to use Bash has been denied",true)]);
  const {run,outcome,plan,trial}=exerciseRunner(t,"run",`require("node:fs").copyFileSync("inputs/S1.txt","captures/S1.txt");process.stdin.resume();console.log(${JSON.stringify(events.map(e=>JSON.stringify(e)).join("\n"))});setInterval(()=>{},5000);`);
  assert.equal(trial.status,2,trial.stderr);
  assert.equal(outcome.process_failure,"strict-repeated-failure");assert.equal(outcome.result,"BLOCKED");
  assert.equal(fs.readFileSync(path.join(run,"artifacts/captures/S1.txt"),"utf8"),task.sources[0].text);
  assert.deepEqual(plan.strict_limits,limits);
  for(const operation of Object.values(plan.commands))assert.ok(plan.argv.includes("Bash("+operation+")"));
  assert.ok(!plan.argv.includes("Edit(./answer.txt)"));
});
function runAt(cwd,op){return spawnSync(process.execPath,[helper,op,scripts],{cwd,encoding:"utf8",timeout:10000});}
function fixture(t){
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),"veritas test "));
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
  const dir=path.join(temp,"observed","cohort",".runs","native","run","task");
  fs.mkdirSync(path.join(dir,"captures"),{recursive:true});
  for(const f of task.sources)fs.writeFileSync(path.join(dir,"captures",f.file),f.text);
  fs.copyFileSync(reference,path.join(dir,"ledger.json"));return dir;
}
const call=(id,name,input)=>({type:"assistant",message:{role:"assistant",content:[{type:"tool_use",id,name,input}]}});
const ret=(id,content,error=false)=>({type:"user",message:{content:[{type:"tool_result",tool_use_id:id,content,is_error:error}]}});
for(const variant of ["valid","interpretation","stale digest","changed after review","no completion","wrong output"]){
  test("runner-owned STANDARD handoff: "+variant,t=>{
    const ledger=JSON.parse(fs.readFileSync(reference));
    if(variant==="interpretation")ledger.claims[0].type="inference";
    for(const review of ledger.reviews)review.review_digest=variant==="stale digest"?"0".repeat(64):"BIND_TO_DRAFT";
    const draft=structuredClone({...ledger,reviews:[]});
    if(variant==="changed after review")draft.claims[0].text+=" Different scope.";
    const events=[{type:"system",subtype:"init",skills:["veritas-research:research"]}];
    const pair=(id,name,input,text)=>events.push(call(id,name,input),ret(id,text));
    pair("skill","Skill",{skill:"veritas-research:research"},"loaded");
    for(const f of task.sources){
      pair("r"+f.file,"Read",{file_path:"inputs/"+f.file},f.text);
      pair("w"+f.file,"Write",{file_path:"captures/"+f.file,content:f.text},"saved");
    }
    pair("draft","Write",{file_path:"ledger.json",content:JSON.stringify(draft)},"saved");
    pair("submitted","Write",{file_path:"ledger.json",content:JSON.stringify(ledger)},"saved");
    if(variant!=="no completion")events.push({type:"result",subtype:"success",result:variant==="wrong output"?"answer.txt":"ledger.json"});
    // The subprocess replaces only the researcher's events. The runner, file system, finalizer and verifier are real.
    const program=`const fs=require("node:fs");process.stdin.resume();
      for(const e of ${JSON.stringify(events)}){
        const t=e.message?.content?.[0];if(t?.name==="Write")fs.writeFileSync(t.input.file_path,t.input.content);
        console.log(JSON.stringify(e));
      }`;
    const {run,plan,outcome,trial}=exerciseRunner(t,"run-host",program);
    assert.equal(plan.argv[plan.argv.indexOf("--tools")+1],"Skill,Read,Write");
    assert.deepEqual(plan.commands,{});
    assert.ok(!plan.argv.some(a=>a.startsWith("Bash(")||a==="Edit(./answer.txt)"));
    assert.equal(outcome.stages.delivered_answer,false);
    const report=JSON.parse(fs.readFileSync(path.join(run,"runner-report.json")));
    assert.equal(fs.existsSync(path.join(run,"artifacts/answer.txt")),false);
    if(variant==="valid"){
      assert.equal(trial.status,0,trial.stderr);assert.equal(outcome.result,"VERIFIED");
      assert.equal(report.coverage.boundary,"EXACT_VALIDATED_OUTPUT");
      assert.equal(fs.readFileSync(report.delivered_file,"utf8"),fs.readFileSync(path.join(path.dirname(reference),"reference-answer.txt"),"utf8"));
      assert.equal(report.coverage.semantic_entailment,"not measured");
    }else{
      assert.equal(trial.status,2);assert.notEqual(outcome.result,"VERIFIED");assert.equal(report.delivered_file,null);
      assert.equal(fs.existsSync(path.join(run,"validated/answer.txt")),false);
      if(variant==="interpretation")assert.match(report.error,/Interpretation labeled established/);
      if(variant==="stale digest")assert.match(report.error,/Stale or invalid review digest/);
    }
  });
}
test("native Bash receipts use stdout and retain the displayed cwd diagnostic for audit",()=>{
  const payload='{"mechanical":"PASS"}',msg=payload+"\nShell cwd was reset to C:\\test";
  const e=ret("b",msg);e.tool_use_result={stdout:payload,stderr:"\nShell cwd was reset to C:\\test",interrupted:false};
  const pair=observe([call("b","Bash",{command:"exact"}),e]).pairs[0];
  assert.equal(pair.stdout,payload);assert.equal(pair.text,msg);
  e.tool_use_result.interrupted=true;assert.equal(observe([call("b","Bash",{}),e]).pairs[0].ok,false);
});
test("one exact finalizer command proves validated file delivery only with a matching trace, digest and final answer",t=>{
  const dir=fixture(t),output=runAt(dir,"finish");assert.equal(output.status,0,output.stderr);
  const file=fs.readFileSync(path.join(dir,"answer.txt"),"utf8"),proof=JSON.parse(output.stdout);
  assert.equal(proof.semantic_entailment,"not measured");assert.equal(proof.quotes_checked,2);
  const events=[{type:"system",subtype:"init",skills:["veritas-research:research"]}];
  function pair(id,name,input,text){events.push(call(id,name,input),ret(id,text));}
  pair("s","Skill",{skill:"veritas-research:research"},"loaded");
  for(const f of task.sources){
    pair("r"+f.file,"Read",{file_path:"inputs/"+f.file},f.text);
    pair("w"+f.file,"Write",{file_path:"captures/"+f.file,content:f.text},"written");
  }
  pair("l","Write",{file_path:"ledger.json",content:fs.readFileSync(reference,"utf8")},"written");
  pair("f","Bash",{command:cmd.finish},output.stdout);
  const end={type:"result",subtype:"success",result:"answer.txt"};events.push(end);
  const grade=()=>assess(events,task,dir,cmd,0);
  assert.equal(grade().result,"VERIFIED");
  end.result=file.trimEnd();assert.equal(grade().stages.delivered_answer,false);
  end.result=file;assert.equal(grade().result,"VERIFIED");
  const block=events.at(-2).message.content[0];block.content=JSON.stringify({...proof,ledger_sha256:"stale"});
  assert.equal(grade().result,"FAILED");block.content=output.stdout;
  fs.appendFileSync(path.join(dir,"answer.txt"),"New fact");assert.equal(grade().result,"FAILED");
  assert.equal(runAt(dir,"finish").status,2);assert.ok(fs.readFileSync(path.join(dir,"answer.txt"),"utf8").endsWith("New fact"));
});
test("finalizer rejects missing evidence, unreviewed and invalid inputs without publishing",t=>{
  const dir=fixture(t),f=path.join(dir,"ledger.json"),l=JSON.parse(fs.readFileSync(f));
  l.reviews=[];fs.writeFileSync(f,JSON.stringify(l));assert.equal(runAt(dir,"finish").status,2);
  l.claims[0].type="observed";fs.writeFileSync(f,JSON.stringify(l));
  const digest=runAt(dir,"digest");assert.equal(digest.status,2);assert.match(JSON.parse(digest.stderr).hint,/reported/);
  fs.copyFileSync(reference,f);fs.appendFileSync(path.join(dir,"captures","S2.txt"),"altered");
  assert.equal(runAt(dir,"finish").status,2);assert.equal(fs.existsSync(path.join(dir,"answer.txt")),false);
});
test("strict stream guard stops repeated errors, persistent denials, exhausted retries, redundant writes and excess calls",()=>{
  function reason(rows){
    const halted=[],consume=strictMonitor(cmd,r=>halted.push(r)),bytes=Buffer.from(rows.map(e=>JSON.stringify(e)).join("\n")+"\n");
    for(let i=0;i<bytes.length;i+=19)consume(bytes.subarray(i,i+19));return halted;
  }
  const failure=(i,command,err)=>[call("b"+i,"Bash",{command}),ret("b"+i,err,true)];
  assert.deepEqual(reason([...failure(1,cmd.finish,"invalid"),...failure(2,cmd.finish,"invalid")]),["strict-repeated-failure"]);
  assert.deepEqual(reason([...failure(1,"one","Permission to use Bash has been denied"),...failure(2,"two","Permission to use Bash has been denied")]),["strict-permission-denials"]);
  assert.deepEqual(reason([1,2,3].flatMap(i=>failure(i,cmd.finish,"error "+i))),["strict-correction-limit"]);
  assert.deepEqual(reason([1,2].flatMap(i=>[call("w"+i,"Write",{file_path:"ledger.json",content:"café"}),ret("w"+i,"ok")])),["strict-unchanged-write"]);
  assert.deepEqual(reason(Array.from({length:limits.tool_calls+1},(_,i)=>call(String(i),"Read",{file_path:"guide"}))),["strict-tool-limit"]);
});
