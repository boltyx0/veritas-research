// Explicitly opt-in native behavior probe. Uses the operator's Claude login.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
const plugin=fileURLToPath(new URL("../plugins/veritas-research",import.meta.url));
const cap=0.05,model="claude-sonnet-4-6";
const tasks=[
  {id:"explicit",prompt:"/veritas-research:research source-only In a fictional notice, 40 of 80 returned forms are signed. What percentage of returned forms is signed? Use just this notice.",shouldActivate:true},
  {id:"automatic",prompt:"Fact-check this report using only these fictional notices. S1: In the local panel the rate rose from 20% to 25%. S2: This wire repeats S1. The report says the two independent studies found a 25 percentage-point increase. Give a corrected finding and cite your evidence.",shouldActivate:true},
  {id:"ordinary",prompt:"Convert 'summer river' to uppercase. Return only the two words.",shouldActivate:false}
];
if(process.argv[2]!=="--execute"){
  console.log(JSON.stringify({tasks:tasks.length,model,nominal_cli_ceiling_usd:cap*tasks.length,needs:"--execute and an authorized Claude login"}));process.exit(0);
}
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-model-smoke-")),rows=[];
try{
  for(const task of tasks){
    const start=performance.now();
    const args=["--restricted","--strict-mcp-config","--setting-sources","","--no-session-persistence","--permission-mode","dontAsk","--permission-prompts","none",
      "--model",model,"--effort","low","--max-budget-usd",String(cap),"--plugin-dir",plugin,"--tools","Skill","--allowedTools","Skill(veritas-research:research)",
      "--output-format","stream-json","--verbose","-p"];
    const p=spawnSync("claude",args,{cwd:tmp,env:{...process.env,CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:"1"},input:task.prompt,
      encoding:"utf8",timeout:25000,windowsHide:true,maxBuffer:2097152});
    const events=[];
    for(const line of (p.stdout??"").trim().split("\n").filter(Boolean)){
      try{events.push(JSON.parse(line));}catch{}
    }
    const init=events.find(e=>e.type==="system" && e.subtype==="init"),result=events.findLast(e=>e.type==="result");
    const uses=events.flatMap(e=>e.type==="assistant"?(e.message?.content??[]).filter(c=>c.type==="tool_use").map(c=>({name:c.name,skill:c.input?.skill??null})):[]);
    const ok=p.status===0 && !!result && !result.is_error;
    rows.push({id:task.id,prompt:task.prompt,model,registered:init?.skills?.includes("veritas-research:research")??null,
      status:ok?"DELIVERED":"BLOCKED",exit:p.status,process_error:p.error?.code??null,latency_ms:Math.round(performance.now()-start),tools_used:uses,
      answer:result?.result??null,error_events:events.filter(e=>e.type==="system" && e.subtype==="api_retry").map(e=>({subtype:e.subtype,error_status:e.error_status??null})),
      model_usage:result?.modelUsage??null,usage:result?.usage??null,reported_usd:result?.total_cost_usd??null});
    if(!ok || !Number.isFinite(result.total_cost_usd) || result.total_cost_usd>cap){process.exitCode=2;break;}
  }
}finally{
  fs.rmSync(tmp,{recursive:true,force:true});
  console.log(JSON.stringify({at:new Date().toISOString(),type:"native development smoke; outside heldout",rows},null,2));
}
