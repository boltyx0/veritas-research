// Offline projection of a single run. Preserve missing telemetry as null.
import fs from "node:fs";
import path from "node:path";
import {observe} from "../native/trace.mjs";
const [dir]=process.argv.slice(2);
const load=(f,def=null)=>fs.existsSync(path.join(dir,f))?JSON.parse(fs.readFileSync(path.join(dir,f),"utf8")):def;
const out=load("outcome.json"),plan=load("plan.json");
const raw=path.join(dir,"stream.jsonl"),events=[];
let malformed=false;
if(fs.existsSync(raw))for(const line of fs.readFileSync(raw,"utf8").split("\n").filter(s=>s.trim())){
  try{events.push(JSON.parse(line));}catch{malformed=true;}
}
const {uses,pairs,result,init}=observe(events);
const limits=events.filter(e=>e.type==="rate_limit_event").map(e=>e.rate_limit_info);
const stopUsage=limits.some(x=>!x || x.status!=="allowed" || x.isUsingOverage===true || x.overageEnabled===true) ||
  !!result?.usage?.fallback_credit || [401,403,429].includes(result?.api_error_status);
const supplied=JSON.parse(fs.readFileSync(new URL("../native/cases.json",import.meta.url))).find(x=>x.id===out?.case_id);
const scope=["OFFLINE","SOURCE-ONLY"].includes(supplied?.mode);
const permittedCommands=Object.values(plan?.commands??{});
const unexpected=scope?uses.filter(u=>{
  if(u.name==="Bash")return !permittedCommands.includes(u.input?.command);
  if(u.name==="Skill")return u.input?.skill!=="veritas-research:research";
  if(!["Read","Write"].includes(u.name) || typeof u.input?.file_path!=="string" || !init?.cwd)return true;
  const rel=path.relative(init.cwd,path.resolve(init.cwd,u.input.file_path)).replaceAll("\\","/");
  return !supplied.sources.some(f=>rel==="inputs/"+f.file || rel==="captures/"+f.file) &&
    !["ledger.json","draft.json","answer.txt"].includes(rel) && !(u.name==="Read"&&rel.startsWith("guide/"));
}).map(u=>({tool:u.name,id:u.id})):null;
const web=result?.usage?.server_tool_use??null;
console.log(JSON.stringify({case_id:out?.case_id??plan?.id??null,package_version:plan?.package_version??null,status:out?.result??out?.status??"BLOCKED",
  provider_model:out?.provider_model??null,process_exit:out?.exit??null,process_failure:out?.process_failure??out?.error??out?.reason??null,
  model_response_completed:out?.model_response_completed??null,trace_gaps:out?.trace_gaps??null,
  activation:out?.activation_observed??null,selection:out?.selection_observed??null,stages:out?.stages??null,
  tool_calls:out?.tool_calls??null,failed_tools:out?.denied_or_failed_tools??null,reconciliation:out?.reconciliation??null,
  contract:plan?.contract??null,model_final_response:result?.result??null,runner_report:out?.runner_report??null,
  final_answer:plan?.contract==="runner-owned-standard-v1"?null:result?.result??null,
  artifact_directory:fs.existsSync(path.join(dir,"artifacts"))?path.join(dir,"artifacts"):null,
  answer_quality:supplied?"PENDING independent grading":null,wall_ms:out?.wall_ms??null,cli_duration_ms:result?.duration_ms??null,
  usage:out?.usage??null,list_price_equivalent_usd:out?.cli_cost_field_usd??null,actual_charge_usd:null,
  usage_stop:stopUsage,limit_events:limits,malformed_trace:malformed,
  source_boundary:scope?{unexpected_tool_attempts:unexpected,web,trace_only:true,
    observed_in_scope:!!out?.model_response_completed && !malformed && !out?.trace_gaps?.length && !unexpected.length &&
      web?.web_search_requests===0 && web?.web_fetch_requests===0}:null,
  native_reviewer:load("grades.json"),trace_events:events.length,paired_tools:pairs.length},null,2));
