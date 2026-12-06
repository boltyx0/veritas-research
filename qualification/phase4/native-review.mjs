// One bounded subscription probe. Only the actual named reviewer's returned judgments are scored.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {createHash,randomUUID} from "node:crypto";
import {fileURLToPath} from "node:url";
import {installCandidate} from "../native/install.mjs";
import {observe,agentReportText} from "../native/trace.mjs";
import {reviewerPermissions} from "../native/permissions.mjs";
import {score} from "../semantics/review.mjs";
import {canonical} from "../../plugins/veritas-research/skills/research/scripts/io.mjs";
const root=fileURLToPath(new URL("../../",import.meta.url));
const hash=b=>createHash("sha256").update(b).digest("hex");
const packetBytes=fs.readFileSync(new URL("./reviewer-packet.json",import.meta.url));
const packet=JSON.parse(packetBytes),commit=JSON.parse(fs.readFileSync(new URL("./reviewer-commitment.json",import.meta.url)));
if(hash(packetBytes)!==commit.packet_file_sha256 || hash(JSON.stringify(packet.items))!==commit.packet_id)throw Error("Packet commitment mismatch");
if(process.argv[2]==="plan"){console.log(JSON.stringify({items:packet.items.length,packet_id:commit.packet_id,model_calls:0}));process.exit(0);}
if(process.argv.length!==3 || process.argv[2]!=="--included-only")throw Error("Confirm remaining included Max usage and disabled credits before passing --included-only");
const dir=path.resolve(".runs","native",randomUUID());
fs.mkdirSync(dir,{recursive:true});console.log(dir);
const save=(f,v)=>fs.writeFileSync(path.join(dir,f),JSON.stringify(v,null,2)+"\n",{flag:"wx",mode:0o600});
const auth=spawnSync("claude",["auth","status","--json"],{encoding:"utf8",timeout:10000});
const a=auth.status===0?JSON.parse(auth.stdout):{};
const alternate=["ANTHROPIC_API_KEY","ANTHROPIC_AUTH_TOKEN","ANTHROPIC_BASE_URL","CLAUDE_CODE_OAUTH_TOKEN","CLAUDE_CODE_USE_BEDROCK","CLAUDE_CODE_USE_VERTEX","CLAUDE_CODE_USE_FOUNDRY"].some(k=>process.env[k]);
if(alternate || a.subscriptionType!=="max" || a.apiProvider!=="firstParty" || !a.loggedIn || a.authMethod!=="claude.ai")throw Error("Included Max route unavailable");
const temp=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-blind-")),work=path.join(temp,"task");
const name="veritas-research:evidence-reviewer",start=Date.now();
let outcome={case_id:"native-reviewer",started_model_process:false,result:"BLOCKED",actual_charge_usd:null};
try{
  fs.mkdirSync(work);
  const installed=installCandidate(temp,path.join(root,"plugins/veritas-research"));
  const args=["--restricted","--setting-sources","","--strict-mcp-config","--permission-mode","dontAsk","--permission-prompts","none",
    "--plugin-dir",installed.root,...reviewerPermissions(name),
    "--no-session-persistence","--output-format","stream-json","--verbose","--effort","low","-p"];
  const prompt="Invoke "+name+" once with its prompt set to the full JSON packet below. The packet includes the response format. Use only this packet. Return the reviewer's response.\n"+JSON.stringify(packet);
  save("plan.json",{case_id:outcome.case_id,package_version:installed.version,argv:args,packet_id:packet.packet_id,prompt_sha256:hash(prompt),reviewer_sha256:hash(fs.readFileSync(path.join(installed.root,"agents/evidence-reviewer.md")))});
  const p=spawnSync("claude",args,{cwd:work,input:prompt,encoding:"utf8",timeout:240000,maxBuffer:8*1024*1024,windowsHide:true,
    env:{...process.env,CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:"1"}});
  fs.writeFileSync(path.join(dir,"stream.jsonl"),p.stdout??"",{flag:"wx",mode:0o600});
  fs.writeFileSync(path.join(dir,"stderr.txt"),p.stderr??"",{flag:"wx",mode:0o600});
  Object.assign(outcome,{started_model_process:!!p.pid,exit:p.status,wall_ms:Date.now()-start});
  if(p.error || p.status!==0)throw Error(p.error?.code??"Native process failed");
  const events=p.stdout.trim().split("\n").map(JSON.parse);
  const {init,result,uses,pairs,pending,invalid}=observe(events);
  Object.assign(outcome,{provider_model:init?.model,usage:result?.usage,model_usage:result?.modelUsage,cli_cost_field_usd:result?.total_cost_usd??null,model_response_completed:result?.subtype==="success"&&!result.is_error});
  const call=pairs.find(v=>!v.parent && ["Agent","Task"].includes(v.name) && v.input?.subagent_type===name);
  if(call && !call.ok)throw Error("Native reviewer tool failed: "+call.text.slice(0,1200));
  if(!outcome.model_response_completed || !call || uses.length!==1 || pending.length || invalid.length)throw Error("Expected one completed, named Agent invocation, no ancillary tool access");
  const seen=JSON.parse(call.input.prompt);
  if(canonical(seen)!==canonical(packet))throw Error("Delivered packet differs from commitment");
  const report=agentReportText(call.text);
  const candidates=[report.trim(), report.split(/\nagentId:/i)[0].trim(),report.match(/`{3}(?:json)?\s*([\s\S]*?)\s*`{3}/i)?.[1]];
  let review;
  for(const candidate of candidates){try{review=JSON.parse(candidate);break;}catch{}}
  if(!review || review.packet_id!==packet.packet_id)throw Error("No attributable JSON judgments in reviewer result");
  save("judgments.json",review);
  // Open examiner material only after the native process exits, in the examiner process.
  const key=fs.readFileSync(path.join(root,".private/phase4-native/examiner.json"));
  if(hash(key)!==commit.key_sha256)throw Error("Examiner key commitment mismatch");
  const grades=score(JSON.parse(key),review);
  save("grades.json",{...grades,cohort:"Phase 4 native reviewer, internal, decision direction only"});
  Object.assign(outcome,{result:grades.returned===packet.items.length?"VERIFIED":"FAILED",review_tool_id:call.id,review_coverage:grades.decision_coverage,false_acceptance:grades.missed_weak_claims,false_rejection:grades.false_rejections});
}catch(e){outcome.error=e.message;process.exitCode=2;}
finally{save("outcome.json",outcome);fs.rmSync(temp,{recursive:true,force:true});}
if(outcome.result!=="VERIFIED")process.exitCode=2;
