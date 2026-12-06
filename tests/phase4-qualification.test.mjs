// These synthetic transport tests never start Claude and produce no model benchmark results.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {spawnSync} from "node:child_process";
import {pathToFileURL,fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url));
const cases=JSON.parse(fs.readFileSync(path.join(root,"qualification/native/cases.json")));
const controls=JSON.parse(fs.readFileSync(path.join(root,"qualification/native/controls.json")));
const ids=[...cases.slice(1),...controls,{id:"native-reviewer"}].map(x=>x.id);
function pilot(t,warning,hostContract=false){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-included-test-"));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  const fake=path.join(tmp,"shim.mjs");
  fs.writeFileSync(path.join(tmp,"summary.json"),JSON.stringify({version:"0.2.0-rc.2",status:"COMPLETED",runs:ids.map(case_id=>({case_id,status:"VERIFIED",
    ...(hostContract && case_id==="standard-product"?{observation:{contract:"runner-owned-standard-v1"}}:{})}))}));
  fs.writeFileSync(fake,`
    import cp from 'node:child_process';
    import {syncBuiltinESMExports} from 'node:module';
    cp.spawnSync=(cmd,args,opts)=>{
      if(cmd!=="claude")throw Error("Unrecognized fixture command");
      const ok=s=>({status:0,stdout:s,stderr:""});
      if(args[0]==="auth")return ok(JSON.stringify({loggedIn:true,authMethod:"claude.ai",apiProvider:"firstParty",subscriptionType:"max"}));
      if(args[0]==="--version")return ok("cli-fixture");
      if(args[0]==="--help")return ok("--bare --restricted --max-budget-usd --strict-mcp-config --permission-prompts --tools");
      if(!args.includes("-p") || args.includes("--bare") || opts.env.ANTHROPIC_API_KEY || opts.env.PRIVATE_EXAMINER_FIXTURE ||
          args[args.indexOf("--tools")+1]!=="" || !args.includes("--disable-slash-commands"))throw Error("Invalid trial isolation");
      const answer=JSON.stringify({answer:"Slate",abstain:false,findings:[{text:"Slate",citations:[{source:"S1",quote:"Slate"}]}]});
      const events=[{type:"system",subtype:"init",model:"test-model"},{type:"assistant",message:{content:[{type:"text",text:answer}]}},
        {type:"rate_limit_event",rate_limit_info:{status:${JSON.stringify(warning?"allowed_warning":"allowed")}}},
        {type:"result",subtype:"success",result:answer,total_cost_usd:0.01,modelUsage:{"test-model":{costBasis:"list"}}}];
      return ok(events.map(x=>JSON.stringify(x)).join("\\n"));
    };syncBuiltinESMExports();
  `);
  const env={...process.env,PRIVATE_EXAMINER_FIXTURE:"hidden"};
  for(const k of ["ANTHROPIC_API_KEY","ANTHROPIC_AUTH_TOKEN","ANTHROPIC_BASE_URL","CLAUDE_CODE_OAUTH_TOKEN","CLAUDE_CODE_USE_BEDROCK","CLAUDE_CODE_USE_FOUNDRY","CLAUDE_CODE_USE_VERTEX"])delete env[k];
  const out=path.join(tmp,"runs");
  const result=spawnSync(process.execPath,["--import",pathToFileURL(fake).href,path.join(root,"evals/run.mjs"),"--execute","--arm","A,B,D,E,F",
    "--case","loom-01","--model","test-model","--included-dev-after",tmp,"--out",out],{input:"INCLUDED\n",encoding:"utf8",env,timeout:10000});
  if(hostContract){assert.ok(!fs.existsSync(out));return {result};}
  assert.ok(fs.existsSync(out),result.stderr);
  const dir=path.join(out,fs.readdirSync(out)[0]);
  return {result,rows:fs.readdirSync(dir).filter(f=>f!=="plan.json").map(f=>JSON.parse(fs.readFileSync(path.join(dir,f))))};
}
test("included development adapter keeps list price apart from billed cost across all arms",t=>{
  const {result,rows}=pilot(t,false);assert.equal(result.status,0,result.stderr);assert.equal(rows.length,5);
  for(const r of rows)for(const c of r.calls){assert.equal(c.usd,null);assert.equal(c.actual_charge_usd,null);assert.equal(c.list_price_usd,0.01);}
});
test("a runner-delivered report cannot satisfy the preregistered native-delivery pilot gate",t=>{
  const {result}=pilot(t,false,true);assert.notEqual(result.status,0);assert.match(result.stderr,/native qualification cohort first/);
});
test("included usage warning preserves the first attempt and stops the five-arm queue",t=>{
  const {result,rows}=pilot(t,true);assert.equal(result.status,2,result.stderr);assert.equal(rows.length,1);
  assert.equal(rows[0].status,"FAILED");assert.equal(rows[0].calls.length,1);assert.equal(rows[0].calls[0].route_stop,true);
});
test("owner batch records completed stage failures, stops on a usage warning and preserves individual attempts",t=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-batch-test-"));
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
  const write=(n,s)=>{const f=path.join(temp,n);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s);};
  for(const n of ["qualification/phase4/run-native.mjs","qualification/native/cases.json","qualification/native/controls.json"])
    write(n,fs.readFileSync(path.join(root,n)));
  // The historical batch only accepts rc.2. Pin its synthetic input to that candidate.
  write("plugins/veritas-research/.claude-plugin/plugin.json",JSON.stringify({version:"0.2.0-rc.2"}));
  const hash="44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a";
  write(".private/phase4-native/examiner.json","{}");
  write("qualification/phase4/reviewer-commitment.json",JSON.stringify({key_sha256:hash}));
  write("shim.mjs",`
    import cp from "node:child_process";import fs from "node:fs";import path from "node:path";import {syncBuiltinESMExports} from "node:module";
    cp.spawnSync=(cmd,args,opts)=>{
      if(cmd==="claude" && args[0]==="auth")return {status:0,stdout:JSON.stringify({loggedIn:true,authMethod:"claude.ai",apiProvider:"firstParty",subscriptionType:"max"})};
      if(cmd!==process.execPath)throw Error("Unexpected child command");
      if(args[0].endsWith("activation.mjs"))return {status:0,stdout:"{}"};
      if(args[0].endsWith("summarize-run.mjs"))return {status:0,stdout:fs.readFileSync(path.join(args[1],"fixture.json"),"utf8")};
      if(!args[0].endsWith("run.mjs") || args[1]!=="run" || args[3]!=="--included-only")throw Error("Unexpected dispatch");
      const id=args[2];const folder=path.join(opts.cwd,".runs","native","fixture");
      fs.mkdirSync(folder,{recursive:true});const failed=id==="standard-product";
      fs.writeFileSync(path.join(folder,"fixture.json"),JSON.stringify({case_id:id,process_exit:0,status:failed?"FAILED":"VERIFIED",model_response_completed:true,trace_gaps:[],usage_stop:id==="deep-science"}));return {status:failed?2:0};
    };syncBuiltinESMExports();
  `);
  const r=spawnSync(process.execPath,["--import",pathToFileURL(path.join(temp,"shim.mjs")).href,path.join(temp,"qualification/phase4/run-native.mjs"),"run"],{input:"INCLUDED\n",encoding:"utf8"});
  assert.equal(r.status,2,r.stderr);
  const base=path.join(temp,".runs/phase4"),dir=path.join(base,fs.readdirSync(base)[0]);
  const report=JSON.parse(fs.readFileSync(path.join(dir,"summary.json")));
  assert.equal(report.status,"STOPPED");assert.match(report.reason,/Usage warning/);
  assert.deepEqual(report.runs.map(x=>[x.case_id,x.status]),[["standard-product","FAILED"],["deep-science","VERIFIED"]]);
  for(const row of report.runs)assert.ok(fs.existsSync(path.join(dir,row.case_id,"summary.json")));
});
