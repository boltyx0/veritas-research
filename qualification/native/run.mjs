// The only network operation in diagnose is an unauthenticated TLS handshake with the documented first-party API.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import tls from "node:tls";
import {spawn,spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {randomUUID} from "node:crypto";
import {assess} from "./trace.mjs";
import {installCandidate} from "./install.mjs";
import {strictWriteRules} from "./permissions.mjs";
import {strictMonitor,limits,standardCommands,helper} from "./strict-limit.mjs";
import {hostContract,deliverReport} from "./host-report.mjs";
import {sha} from "../../plugins/veritas-research/skills/research/scripts/io.mjs";
const repo=fileURLToPath(new URL("../../",import.meta.url));
const plugin=path.join(repo,"plugins/veritas-research");
const readCase=name=>JSON.parse(fs.readFileSync(new URL(name,import.meta.url)));
const cases=readCase("cases.json"),controls=readCase("controls.json").map(v=>({...v,control:true}));
const [command="plan",id,consent]=process.argv.slice(2);
const host=command==="run-host";
const json=v=>JSON.stringify(v,null,2)+"\n";
const selected=[...cases,...controls].find(t=>t.id===id);
if(command==="plan"){console.log(json({model_calls:0,cases:cases.map(({id,mode,domain})=>({id,mode,domain})),activation_controls:controls.map(({id})=>id)}));process.exit(0);}
if(!["install","diagnose","run","run-host"].includes(command) || command==="run" && !selected || host && id!=="standard-product")
  throw Error("Use plan | install | diagnose | run CASE --included-only | run-host standard-product --included-only");
const runDir=path.resolve(".runs","native",randomUUID());
fs.mkdirSync(runDir,{recursive:true,mode:0o700});
const persist=(file,data)=>fs.writeFileSync(path.join(runDir,file),json(data),{flag:"wx",mode:0o600});
const now=()=>new Date().toISOString();
if(command==="install"){
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-install-qualification-"));
  try{
    const {root,id,version,details}=installCandidate(temp,plugin);
    const receipt={at:now(),id,version,details:details.replaceAll(root,"<installed>"),model_calls:0};
    persist("install.json",receipt);console.log(json({directory:runDir,...receipt}));
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
  process.exit(0);
}
const env={...process.env,CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:"1"};
// A native fast-fail can terminate Node without running catch/finally. Keep the last stage on disk.
function preflight(stage,event,details={}){
  fs.appendFileSync(path.join(runDir,"preflight.jsonl"),JSON.stringify({at:now(),stage,event,...details})+"\n",
    {mode:0o600,flush:true});
}
preflight("runner","start",{command,case_id:id??null,pid:process.pid,node:process.version,arch:process.arch,executable:process.execPath});
fs.writeSync(2,"Native "+command+" preflight: "+runDir+"\n");
const reject=(reason,details={})=>{
  persist("outcome.json",{case_id:id??null,status:"BLOCKED",reason,...details,started_model_process:false,model_calls_initiated:0,telemetry:null});
  fs.writeSync(2,reason+"\n");
  process.exit(2);
};
function local(stage,args){
  preflight(stage,"start");
  const p=spawnSync("claude",args,{encoding:"utf8",windowsHide:true,timeout:10000,env});
  const details={child_pid:p.pid??null,native_exit:p.status,signal:p.signal??null,spawn_error:p.error?.code??null};
  preflight(stage,"end",details);
  if(p.signal || p.error?.code==="ETIMEDOUT" || (Number.isInteger(p.status) && (p.status>>>0)>=0x80000000)){
    const code=p.status==null?(p.error?.code??p.signal):"0x"+(p.status>>>0).toString(16);
    reject("Native "+stage+" probe stopped abnormally ("+code+")",{stage,...details});
  }
  return {ok:p.status===0,out:p.stdout??""};
}
async function transport(){
  const start=performance.now();
  return await new Promise(resolve=>{
    let settled=false;
    const socket=tls.connect({host:"api.anthropic.com",port:443,servername:"api.anthropic.com",rejectUnauthorized:true});
    const end=(ok,code)=>{if(settled)return;settled=true;socket.destroy();resolve({ok,code,elapsed_ms:Math.round(performance.now()-start)});};
    socket.once("secureConnect",()=>end(true,"TLS_CONNECTED"));
    socket.once("error",e=>end(false,e.code??"CONNECTION_ERROR"));
    socket.setTimeout(5000,()=>end(false,"TIMEOUT"));
  });
}
const auth=local("auth",["auth","status","--json"]);
let account={};try{account=JSON.parse(auth.out);}catch{}
const help=local("help",["--help"]).out;
const alternate=["ANTHROPIC_API_KEY","ANTHROPIC_AUTH_TOKEN","ANTHROPIC_BASE_URL","CLAUDE_CODE_OAUTH_TOKEN","CLAUDE_CODE_USE_BEDROCK","CLAUDE_CODE_USE_VERTEX","CLAUDE_CODE_USE_FOUNDRY"].filter(key=>env[key]);
const version=local("version",["--version"]).out.trim();
preflight("tls","start");
const tlsResult=await transport();
preflight("tls","end",tlsResult);
const diag={at:now(),version,logged_in:account.loggedIn??null,auth_method:account.authMethod??null,
  provider:account.apiProvider??null,subscription:account.subscriptionType??null,alternate_credential_or_provider_fields:alternate,
  flags:["--restricted","--tools","--strict-mcp-config","--permission-prompts","--output-format","--plugin-dir"].every(f=>help.includes(f)),
  tls:tlsResult,tls_scope:"direct TLS only; proxy-mediated hosts can differ",model_entitlement:"unverified",usage_credits_setting:"not exposed by auth status"};
persist("diagnostics.json",diag);
console.log(json({directory:runDir,...diag}));
if(command==="diagnose")process.exit(diag.tls.ok?0:2);
if(!diag.tls.ok)reject("Provider transport unavailable; no research invocation started");
if(!diag.flags || !diag.logged_in || diag.auth_method!=="claude.ai" || diag.provider!=="firstParty" || alternate.length)reject("Expected a clean native first-party subscription route");
if(host && diag.subscription!=="max")reject("Runner-owned smoke requires a first-party Max session");
if(consent!=="--included-only")reject("Verify included usage and disabled pay-as-you-go credits in Claude settings, then pass --included-only");
const temp=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-native-"));
const work=path.join(temp,"task");
const started=Date.now();
try{
  fs.mkdirSync(work);
  const installed=installCandidate(temp,plugin);
  const loaded=installed.root;
  const skill=path.join(loaded,"skills","research"),cli=path.join(skill,"scripts","veritas.mjs").replaceAll("\\","/");
  const head='node "'+cli+'" ';
  const compact=selected.mode==="STANDARD";
  const commands=host?{}:compact?standardCommands(cli):
    Object.fromEntries(Object.entries({draftPacket:"packet draft.json",packet:"packet ledger.json",check:"check ledger.json captures",answer:"answer ledger.json captures",coverage:"coverage ledger.json captures answer.txt"}).map(([k,v])=>[k,head+v]));
  const needsReview=["DEEP","AUDIT"].includes(selected.mode),strict=!!selected.mode && selected.mode!=="QUICK";
  const tools=["Skill"],permissions=["Skill(veritas-research:research)"];
  let prompt=selected.question;
  if(!selected.control){
    fs.mkdirSync(path.join(work,"inputs"));fs.mkdirSync(path.join(work,"captures"));
    for(const f of selected.sources)fs.writeFileSync(path.join(work,"inputs",f.file),f.text);
    tools.push("Read");permissions.push("Read(./inputs/**)");
    prompt="Use the installed Skill tool to invoke veritas-research:research with mode "+selected.mode+". "+prompt+
      "\nUse only these fictional source files: "+selected.sources.map(f=>"inputs/"+f.file).join(", ")+".";
    if(strict){
      prompt+="\nUse the Read tool on each individual input file so the source-inspection stage can be observed.";
      fs.cpSync(path.join(skill,"schemas"),path.join(work,"guide/schemas"),{recursive:true});
      fs.cpSync(path.join(skill,"examples"),path.join(work,"guide/examples"),{recursive:true});
      fs.cpSync(path.join(skill,"references"),path.join(work,"guide/references"),{recursive:true});
      tools.push("Write");
      if(!host)tools.push("Bash");
      permissions.push("Read(./guide/**)","Read(./ledger.json)",...(host?[]:["Read(./draft.json)"]),"Read(./captures/**)",
        ...strictWriteRules(selected.sources).filter(rule=>!compact || !["Edit(./draft.json)","Edit(./answer.txt)"].includes(rule)),
        ...Object.values(commands).map(cmd=>"Bash("+cmd+")"));
      const hashes=selected.sources.map(f=>[f.file,sha(f.text)]);
      prompt+="\nRead guide/examples/ledger.json and, when needed, guide/schemas/ledger-1.0.json or guide/references/ledger.md. Use Read on individual files. Copy each source once using Write to captures/ under its original basename. Operator hashes: "+JSON.stringify(hashes)+". Session opened "+now()+". Record honest timestamps and unknown budget readings as null. Allowed shell commands: "+JSON.stringify(commands)+".";
      if(host){
        prompt+=" This is a structured submission to the operator. All guides are inside the working directory. Create ledger.json with claims, evidence and empty reviews. Use state INFERENCE for a supported inference; SUPPORTED is invalid for interpretations. Read your evidence critically and write ledger.json a second time, keeping the entire assessed snapshot identical and adding one self review per claim with your decision, matching state, evidence and substantive reason. Use BIND_TO_DRAFT for each review_digest. If the claims need revision, write the revised empty-review draft first. The runner binds the hash and produces the report after your process exits. Return only ledger.json. All deterministic operations belong to the runner.";
      }else if(compact){
        const schema=JSON.parse(fs.readFileSync(path.join(skill,"schemas/ledger-1.0.json"),"utf8"));
        prompt+=" Claim types: "+schema.properties.claims.items.properties.type.enum.join(", ")+". Write ledger.json with your claims and evidence, initially with empty reviews. Use the digest command to bind your substantive self-review. Record your actual review decisions and reasons in ledger.json. Plain text with no heading uses locator null and the line field for line numbers. Run finish: it checks, renders, validates coverage and publishes answer.txt. On success reply with exactly the filename answer.txt. On failure correct the reported field once. Stop on persistent failure and report which step failed. Never hand-copy the report or write the answer file yourself.";
      }else{
        prompt+=" Deliver a strict answer file. The packet command supplies the review digest. After a passing check write the exact answer command output including its final newline to answer.txt, verify with coverage and reply with only answer.txt.";
      }
      if(needsReview){
        tools.push("Agent");permissions.push("Agent(veritas-research:evidence-reviewer)");
        prompt+="\nBefore review write your populated draft ledger to draft.json. Run draftPacket, then invoke veritas-research:evidence-reviewer in a separate Agent. Pass a JSON prompt with packet equal to the complete returned packet, plus instructions to return one JSON object with judgments [{claim,decision,reason}], where decision is keep, revise or remove. Preserve draft.json. Resolve adverse judgments in ledger.json. For changed claims obtain a fresh separate review of the final packet before recording approvals. Use the actual review outcome and identify unresolved items.";
      }
    }
  }
  const args=["--restricted","--setting-sources","","--strict-mcp-config","--no-session-persistence","--permission-mode","dontAsk","--permission-prompts","none",
    "--plugin-dir",loaded,"--tools",tools.join(","),"--allowedTools",...permissions,"--output-format","stream-json","--verbose","--effort","low","-p"];
  const packageFiles=fs.readdirSync(skill+"/scripts").sort();
  persist("plan.json",{id,mode:selected.mode??"activation",started:now(),question:prompt,commands,argv:args,
    ...(host?{contract:hostContract}:{}),
    ...(compact?{strict_limits:limits,finalizer_sha256:sha(fs.readFileSync(helper))}:{}),
    scope:"development only; real disposable marketplace install and session loading of the registered folder",installed_id:installed.id,source_hashes:selected.sources?.map(f=>[f.file,sha(f.text)])??[],
    package_version:JSON.parse(fs.readFileSync(path.join(loaded,".claude-plugin/plugin.json"))).version,
    runtime_hashes:Object.fromEntries(packageFiles.map(f=>[f,sha(fs.readFileSync(path.join(skill,"scripts",f)))])),
    skill_sha256:sha(fs.readFileSync(path.join(skill,"SKILL.md"))),reviewer_sha256:sha(fs.readFileSync(path.join(loaded,"agents/evidence-reviewer.md")))});
  const out=fs.openSync(path.join(runDir,"stream.jsonl"),"wx",0o600),err=fs.openSync(path.join(runDir,"stderr.txt"),"wx",0o600);
  let bytes=0,fault=null;
  const child=spawn("claude",args,{cwd:work,env,windowsHide:true,stdio:["pipe","pipe","pipe"]});
  const stop=reason=>{if(!fault){fault=reason;child.kill();}};
  const monitor=compact?strictMonitor(commands,stop):null;
  const consume=(fd,b)=>{bytes+=b.length;if(bytes<=8*1024*1024)fs.writeSync(fd,b);else stop("trace-size-limit");};
  child.stdout.on("data",b=>{consume(out,b);if(!fault)monitor?.(b);});child.stderr.on("data",b=>consume(err,b));
  child.stdin.on("error",()=>{});child.stdin.end(prompt);
  const timeout=setTimeout(()=>stop("wall-time-limit"),compact?limits.wall_ms:strict?360000:60000);
  const interrupt=()=>stop("operator-interrupted");
  process.once("SIGINT",interrupt);process.once("SIGTERM",interrupt);
  const exit=await new Promise(resolve=>{child.on("error",e=>{fault=e.code??e.message;});child.on("close",resolve);});
  clearTimeout(timeout);process.off("SIGINT",interrupt);process.off("SIGTERM",interrupt);fs.closeSync(out);fs.closeSync(err);
  const events=[];
  for(const line of fs.readFileSync(path.join(runDir,"stream.jsonl"),"utf8").split("\n").filter(s=>s.trim())){
    try{events.push(JSON.parse(line));}catch{fault??="incomplete stream";}
  }
  const outcome=assess(events,selected,work,commands,exit,!fault,host);
  if(host){
    const report=await deliverReport(outcome,selected,work,runDir,path.dirname(cli));
    persist("runner-report.json",report);
    outcome.contract=hostContract;
    outcome.runner_report=report.delivered_file;
    outcome.stages.runner_mechanical_verification=report.mechanical?.mechanical==="PASS";
    outcome.stages.runner_final_coverage=report.coverage?.boundary==="EXACT_VALIDATED_OUTPUT";
    outcome.stages.runner_delivered_answer=report.status==="VERIFIED";
    if(outcome.result==="HANDOFF")outcome.result=report.status;
  }
  // Only preserve declared development artifacts, without following links.
  const artifacts=path.join(runDir,"artifacts");fs.mkdirSync(artifacts);
  for(const file of ["answer.txt","ledger.json","draft.json",...((selected.sources??[]).map(f=>"captures/"+f.file))]){
    const src=path.join(work,file);
    if(fs.existsSync(src) && !fs.lstatSync(path.dirname(src)).isSymbolicLink() && fs.lstatSync(src).isFile() && fs.statSync(src).size<=2097152){
      const dst=path.join(artifacts,file);fs.mkdirSync(path.dirname(dst),{recursive:true});fs.copyFileSync(src,dst);
    }
  }
  const receipt={case_id:id,started_model_process:true,exit,process_failure:fault,wall_ms:Date.now()-started,...outcome};
  persist("outcome.json",receipt);console.log(json(receipt));if(outcome.result!=="VERIFIED")process.exitCode=2;
}finally{fs.rmSync(temp,{recursive:true,force:true});}
