import fs from "node:fs";
import path from "node:path";
import {readJSON,boundedRead,utf8,sha,canonical,parse} from "../../plugins/veritas-research/skills/research/scripts/io.mjs";
import {verify,packet as reviewerPacket} from "../../plugins/veritas-research/skills/research/scripts/verify.mjs";
import {coverage} from "../../plugins/veritas-research/skills/research/scripts/coverage.mjs";

const skillName="veritas-research:research";
function suppliedPacket(prompt,expected){
  try{return canonical(JSON.parse(prompt).packet)===canonical(expected);}catch{return false;}
}
function judgments(result,ids){
  result=agentReportText(result);
  // Agent results may include a fenced JSON block followed by tool metadata.
  const candidates=[result.trim(),result.match(/^\s*\x60\x60\x60(?:json)?\s*([\s\S]*?)\s*\x60\x60\x60/m)?.[1],result.split(/\nagentId:/)[0].trim()];
  for(const candidate of candidates){
    try{
      const list=JSON.parse(candidate).judgments;
      if(Array.isArray(list) && list.length===ids.length && new Set(list.map(x=>x.claim)).size===ids.length &&
        list.every(v=>ids.includes(v.claim) && ["keep","revise","remove"].includes(v.decision) && typeof v.reason==="string" && v.reason.trim()))return list;
    }catch{}
  }
  return null;
}
function resultText(content){
  return Array.isArray(content)?content.filter(c=>c.type==="text").map(c=>c.text).join("\n"):typeof content==="string"?content:"";
}
// Claude Code 2.1.332 indents a subagent's own report inside its hand-back frame.
export function agentReportText(text){
  const marker="The report follows:\n";
  if(!text.startsWith("[Subagent hand-back] ") || !text.includes(marker))return text;
  const lines=text.slice(text.indexOf(marker)+marker.length).split("\n");
  return lines.every(s=>!s || s.startsWith("  "))?lines.map(s=>s.slice(2)).join("\n"):text;
}
export function observe(events){
  const uses=new Map(),pairs=[],invalid=[];
  for(const [seq,e] of events.entries()){
    for(const block of Array.isArray(e.message?.content)?e.message.content:[]){
      if(e.type==="assistant" && block.type==="tool_use"){
        if(!block.id || uses.has(block.id)){invalid.push("missing or repeated tool ID");continue;}
        uses.set(block.id,{seq,id:block.id,name:block.name,input:block.input,parent:e.parent_tool_use_id??null});
      }
      if(e.type==="user" && block.type==="tool_result"){
        const u=uses.get(block.tool_use_id);
        if(!u || pairs.some(v=>v.id===u.id)){invalid.push("ambiguous tool result");continue;}
        // Bash display text can append host diagnostics from stderr to clean JSON stdout.
        const native=u.name==="Bash" && e.message.content.filter(b=>b.type==="tool_result").length===1?e.tool_use_result:null;
        const text=resultText(block.content);
        pairs.push({...u,end:seq,ok:!block.is_error && !native?.interrupted,text,
          stdout:typeof native?.stdout==="string"?native.stdout:text});
      }
    }
  }
  return {uses:[...uses.values()],pairs,invalid,init:events.find(e=>e.type==="system" && e.subtype==="init"),
    result:events.findLast(e=>e.type==="result"),pending:[...uses.keys()].filter(id=>!pairs.some(p=>p.id===id))};
}

export function assess(events,task,dir,commands,exit,traceComplete=true,hostHandoff=false){
  const {uses,pairs,invalid,init,result,pending}=observe(events);
  const good=pairs.filter(p=>p.ok && !p.parent),turn=events.some(e=>e.type==="assistant" && !e.error && e.message?.role==="assistant");
  const complete=traceComplete && !pending.length && !invalid.length && !!turn && !!init && exit===0 && result?.subtype==="success" && !result.is_error && typeof result.result==="string" && !!result.result.trim();
  const skillCall=good.find(p=>p.name==="Skill" && p.input?.skill===skillName);
  const local=f=>path.resolve(dir,f);
  const wrote=(name,bytes)=>good.filter(p=>p.name==="Write" && typeof p.input?.file_path==="string" &&
    local(p.input.file_path)===local(name) && typeof p.input.content==="string" && sha(p.input.content)===sha(bytes)).at(-1);
  const attempted=uses.some(u=>u.name==="Skill" && u.input?.skill===skillName);
  const activation=!!skillCall?true:complete && task.control && !attempted?false:null;
  const base={registered:init?.skills?.includes(skillName)??null,activation_observed:activation,selection_observed:attempted?true:complete?false:null,model_response_completed:!!complete,
    tool_calls:complete?uses.length:null,tool_calls_seen:uses.length,denied_or_failed_tools:pairs.filter(p=>!p.ok).length,
    trace_gaps:[...invalid,...pending],provider_model:init?.model??null,usage:result?.usage??null,model_usage:result?.modelUsage??null,
    cli_cost_field_usd:result?.total_cost_usd??null,actual_charge_usd:null,stages:{}};
  if(task.control)return {...base,result:complete && base.registered && activation===task.expected?"VERIFIED":complete?"FAILED":"BLOCKED"};
  const s=base.stages;
  s.plugin_inventory=base.registered===true;
  // Direct slash expansion need not produce a Skill event. A missing event stays unobserved.
  s.skill_execution=!!skillCall;
  const files=task.sources;
  s.source_reads=files.every(f=>good.some(p=>p.name==="Read" && typeof p.input?.file_path==="string" &&
    local(p.input.file_path)===local("inputs/"+f.file) && f.text.trimEnd().split("\n").every(line=>p.text.includes(line))));
  s.delivered_answer=task.mode==="QUICK" && !!complete;
  if(task.mode==="QUICK"){
    s.quick_no_delegation=!!complete && !uses.some(u=>["Agent","Task"].includes(u.name));
    return {...base,result:Object.values(s).every(Boolean)?"VERIFIED":complete?"FAILED":"BLOCKED",quality:"requires independent grading"};
  }
  try{
    const captures=local("captures");
    if(!fs.lstatSync(captures).isDirectory())throw Error("Capture root is not a real directory");
    s.captured_sources=files.every(f=>{
      const bytes=boundedRead(path.join(captures,f.file));
      return sha(bytes)===sha(f.text) && !!wrote("captures/"+f.file,bytes);
    });
    const ledgerBytes=boundedRead(local("ledger.json")),l=readJSON(local("ledger.json"));
    const finalWrite=wrote("ledger.json",ledgerBytes);
    s.normalized_ledger=!!finalWrite && l.session.mode===task.mode && l.sources.length===files.length &&
      new Set(l.sources.map(x=>x.capture)).size===files.length &&
      l.sources.every(x=>x.status==="captured" && files.some(f=>f.file===x.capture && sha(f.text)===x.sha256));
    if(hostHandoff){
      const writes=good.filter(p=>p.name==="Write" && local(p.input.file_path)===local("ledger.json"));
      const draft=writes.at(-2);
      const final=writes.at(-1);
      const afterEvidence=draft && files.every(f=>good.some(p=>p.name==="Read" && local(p.input.file_path)===local("inputs/"+f.file) && p.end<draft.seq &&
        f.text.trimEnd().split("\n").every(line=>p.text.includes(line))) &&
        good.some(p=>p.name==="Write" && local(p.input.file_path)===local("captures/"+f.file) && sha(p.input.content)===sha(f.text) && p.end<draft.seq));
      s.reviewed_snapshot=!!afterEvidence && final===finalWrite && draft.end<final.seq &&
        canonical(parse(draft.input.content))===canonical({...l,reviews:[]});
      const capturedPaths=files.map(f=>local("captures/"+f.file)),inputPaths=files.map(f=>local("inputs/"+f.file));
      const scoped=uses.every(u=>{
        if(u.parent)return false;
        if(u.name==="Skill")return u.input.skill===skillName;
        if(!["Read","Write"].includes(u.name) || typeof u.input.file_path!=="string")return false;
        const target=local(u.input.file_path);
        if(target===local("ledger.json") || capturedPaths.includes(target))return true;
        return u.name==="Read" && (inputPaths.includes(target) || target.startsWith(local("guide")+path.sep));
      });
      s.structured_handoff=!!complete && result.result.trim()==="ledger.json" && l.session.question===task.question &&
        l.claims.length>0 && scoped;
      const ready=[s.plugin_inventory,s.skill_execution,s.source_reads,s.captured_sources,s.normalized_ledger,s.reviewed_snapshot,s.structured_handoff].every(Boolean);
      return {...base,submission_sha256:sha(ledgerBytes),draft_tool_id:draft?.id,submission_tool_id:final?.id,
        result:ready?"HANDOFF":complete?"FAILED":"BLOCKED",quality:"requires independent grading"};
    }
    const r=verify(l,captures);
    s.recorded_claims=!!finalWrite && !!l.claims.length && r.mechanical==="PASS";
    const tool=(name,after=-1)=>good.filter(p=>p.name==="Bash" && p.input?.command===commands[name] && p.seq>after).at(-1);
    const check=tool("check",finalWrite?.end??Infinity);
    let receipt;
    try{receipt=JSON.parse(check?.stdout??"");}catch{}
    s.mechanical_verification=!!check && r.mechanical==="PASS" && receipt?.mechanical==="PASS" && receipt?.ledger_sha256===r.ledger_sha256;
    const final=boundedRead(local("answer.txt"));
    const boundary=coverage(l,r,utf8(final));
    const answerWrite=wrote("answer.txt",final);
    const rendered=tool("answer",check?.end??Infinity);
    const covered=tool("coverage",answerWrite?.end??Infinity);
    let binding;
    try{binding=JSON.parse(covered?.stdout??"");}catch{}
    s.final_coverage=!!rendered && rendered.stdout.trimEnd()===utf8(final).trimEnd() && !!answerWrite && rendered.end<answerWrite.seq && !!covered &&
      binding?.answer_sha256===sha(final) && binding?.ledger_sha256===r.ledger_sha256 &&
      binding?.boundary==="EXACT_VALIDATED_OUTPUT" && !!boundary.format;
    if(commands.finish && task.mode==="STANDARD"){
      const finished=tool("finish",finalWrite?.end??Infinity);
      let proof;
      try{proof=JSON.parse(finished?.stdout??"");}catch{}
      s.mechanical_verification=!!finalWrite && !!finished && r.mechanical==="PASS" && proof?.mechanical==="PASS" &&
        proof.ledger_sha256===r.ledger_sha256 && proof.quotes_checked===r.quotes_checked;
      s.final_coverage=s.mechanical_verification && proof.answer_sha256===sha(final) && proof.file==="answer.txt" &&
        proof.format==="answer" && boundary.format==="answer" && proof.boundary===boundary.boundary;
    }
    s.delivered_answer=!!complete && (result.result.trim()==="answer.txt" || result.result===utf8(final)) && s.final_coverage;
    if(["AUDIT","DEEP"].includes(task.mode)){
      const draftBytes=boundedRead(local("draft.json"));
      const draft=JSON.parse(utf8(draftBytes));
      const draftWrite=wrote("draft.json",draftBytes);
      const packet=tool("draftPacket",draftWrite?.end??Infinity);
      let inputPacket;
      try{inputPacket=JSON.parse(packet?.stdout??"");}catch{}
      const rev=good.find(p=>["Agent","Task"].includes(p.name) && p.input?.subagent_type==="veritas-research:evidence-reviewer" &&
        p.seq>(packet?.end??Infinity) && typeof inputPacket?.review_digest==="string" && canonical(inputPacket)===canonical(reviewerPacket(draft)) &&
        suppliedPacket(p.input.prompt,inputPacket) && !!p.text.trim());
      s.separate_reviewer_invoked=!!rev;
      const changed=draft.claims.filter(c=>!l.claims.some(v=>v.id===c.id && canonical(v)===canonical(c))).map(c=>c.id);
      const decisions=rev?judgments(rev.text,draft.claims.map(c=>c.id)):null;
      const finalReviewPacket=tool("packet",rev?.end??Infinity);
      let finalPacket;
      try{finalPacket=JSON.parse(finalReviewPacket?.stdout??"");}catch{}
      const usable=p=>p && canonical(p)===canonical(reviewerPacket(l)) && l.claims.every(c=>{
        const latest=l.reviews.filter(v=>v.claim===c.id).at(-1);
        return latest?.review_digest===p.review_digest && latest.method==="separate";
      });
      const currentReviewer=usable(inputPacket) && decisions?.every(v=>v.decision==="keep")?rev:usable(finalPacket)?good.find(p=>["Agent","Task"].includes(p.name) &&
        p.input?.subagent_type==="veritas-research:evidence-reviewer" && p.seq>finalReviewPacket.end &&
        suppliedPacket(p.input.prompt,finalPacket) && judgments(p.text,l.claims.map(c=>c.id))?.every(v=>v.decision==="keep")):null;
      s.reconciliation_trace=!!decisions && draft.claims.length>0 && !!currentReviewer && (finalWrite?.seq??-1)>currentReviewer.end &&
        decisions.every(v=>v.decision==="keep" || (v.decision==="remove"?!l.claims.some(c=>c.id===v.claim):changed.includes(v.claim)));
      base.reconciliation={changed_claim_ids:changed,review_result_id:rev?.id??null,
        semantic_resolution:"requires blind inspection of reviewer output, draft and final answer"};
    }
    base.ledger_sha256=r.ledger_sha256;base.answer_sha256=sha(final);
  }catch(e){base.artifact_error=e.message;}
  return {...base,result:complete && !base.artifact_error && Object.values(s).every(Boolean)?"VERIFIED":complete?"FAILED":"BLOCKED",quality:"requires independent grading"};
}
