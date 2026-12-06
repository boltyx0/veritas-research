import fs from "node:fs";
import path from "node:path";
import {randomUUID,randomInt} from "node:crypto";
import {cases,sources,manifest,read,taskPacket,decode,verifyFixtureRevision} from "./protocol.mjs";
import {grade,aggregate,paired,rubrics,validateReview,kappa,rate,describe} from "./metrics.mjs";
import {sha} from "../plugins/veritas-research/skills/research/scripts/io.mjs";
const [cmd,dir,...args]=process.argv.slice(2);
if(!["score","blind","review"].includes(cmd) || !dir)throw Error("Use score DIR | blind DIR NEW_DIR | review BLIND_DIR SHEET_A SHEET_B [ADJUDICATED]");
const json=f=>JSON.parse(fs.readFileSync(f,"utf8"));
const scorerRevision=sha(JSON.stringify(["score.mjs","metrics.mjs","protocol.mjs"].map(f=>
  sha(fs.readFileSync(new URL(f,import.meta.url))))));
const print=o=>console.log(JSON.stringify({scorer_revision:scorerRevision,...o},null,2));
if(cmd==="review"){
  const key=json(path.join(dir,"examiner-key.json")),a=json(args[0]),b=json(args[1]),adj=args[2]?json(args[2]):null;
  if(!a.reviewer?.trim() || !b.reviewer?.trim() || a.reviewer.trim()===b.reviewer.trim())throw Error("Distinct reviewer IDs required");
  const readSheet=sheet=>{
    const rows=new Map(sheet.items.map(x=>[x.blind_id,x]));
    if(rows.size!==sheet.items.length || rows.size!==key.length)throw Error("Sheet length mismatch");
    return key.map(k=>{
      const r=rows.get(k.blind_id);
      if(!r)throw Error("Missing blind ID");
      validateReview(r);
      if(k.delivery_failed && (r.usefulness!==0 || r.answer_completeness[0]!==0 || !r.answer_completeness[1]))
        throw Error("Failed delivery requires zero usefulness and zero of the applicable required facets");
      return r;
    });
  };
  const first=readSheet(a),second=readSheet(b);
  const result={agreement_usefulness:kappa(first.map(r=>r.usefulness),second.map(r=>r.usefulness))};
  result.exact_count_pair_agreement=Object.fromEntries(Object.keys(rubrics).map(k=>[k,rate(first.filter((r,i)=>String(r[k])===String(second[i][k])).length,first.length)]));
  const report=list=>{
    const rows=list.map((r,i)=>({...key[i],...Object.fromEntries(Object.keys(rubrics).map(k=>[k,r[k][1]?r[k][0]/r[k][1]:null])),usefulness:r.usefulness}));
    const arms=[...new Set(key.map(r=>r.arm))];
    return {by_arm:Object.fromEntries(arms.map(arm=>{
      const s=list.filter((_,i)=>key[i].arm===arm);
      return [arm,{...Object.fromEntries(Object.keys(rubrics).map(k=>[k,rate(s.reduce((n,r)=>n+r[k][0],0),s.reduce((n,r)=>n+r[k][1],0))])),usefulness:describe(s.map(r=>r.usefulness))}];
    })),paired_E_minus_A_task_means:Object.fromEntries([...Object.keys(rubrics),"usefulness"].map(k=>[k,paired(rows,"E","A",k)]))};
  };
  result.reviewers=[report(first),report(second)];
  if(adj)result.adjudicated=report(readSheet(adj));
  print(result);
}else{
  verifyFixtureRevision();
  const gold=read("gold.json");if(sha(JSON.stringify(gold))!==manifest.files["gold.json"])throw Error("Gold revision changed");
  const plan=json(path.join(dir,"plan.json"));
  if(Object.entries(manifest.files).some(([file,hash])=>plan.dataset_sha256?.[file]!==hash) ||
    plan.dataset!==manifest.version)throw Error("Scoring requires the planned dataset revision");
  const lookup=new Map(cases.map(c=>[c.id,c]));
  if(["model","cli","prompt_revision"].some(k=>typeof plan[k]!=="string" || !plan[k].trim()) ||
    !["frozen","trigger"].includes(plan.track) || !Array.isArray(plan.arms) || !plan.arms.length ||
    plan.arms.some(a=>!["A","B","D","E","F"].includes(a)) || new Set(plan.arms).size!==plan.arms.length ||
    (plan.track==="trigger" && (plan.arms.length!==1 || plan.arms[0]!=="D")) ||
    !Number.isSafeInteger(plan.repeat) || plan.repeat<1 || plan.repeat>10 ||
    !Array.isArray(plan.case_ids) || !plan.case_ids.length || plan.cases!==plan.case_ids.length ||
    (plan.planned_trials!==undefined && plan.planned_trials!==plan.cases*plan.arms.length*plan.repeat) ||
    new Set(plan.case_ids).size!==plan.cases || plan.case_ids.some(id=>{
      const c=lookup.get(id);
      return !c || (plan.split!==undefined && c.split!==plan.split) || (plan.track==="frozen" && c.tags.includes("non-activation"));
    }))throw Error("Invalid trial plan");
  const rows=fs.readdirSync(dir).filter(f=>f.endsWith(".json") && f!=="plan.json").map(f=>json(path.join(dir,f)));
  if(rows.some(r=>r.run_id!==plan.run_id || r.model!==plan.model || r.cli!==plan.cli || r.prompt_revision!==plan.prompt_revision || r.dataset!==plan.dataset || r.track!==plan.track))throw Error("Mixed experiment revisions or cohorts");
  if(new Set(rows.map(r=>[r.id,r.arm,r.rep].join("|"))).size!==rows.length)throw Error("Duplicate trial");
  if(rows.some(r=>!plan.case_ids.includes(r.id) || !plan.arms.includes(r.arm) || !Number.isInteger(r.rep) || r.rep<0 || r.rep>=plan.repeat))
    throw Error("Unplanned trial");
  for(const row of rows){
    if(!["OK","FAILED","IN_PROGRESS"].includes(row.status) || !Array.isArray(row.calls) ||
      row.calls.some(c=>!c || typeof c!=="object" || (c.activated!=null && typeof c.activated!=="boolean")) ||
      row.group!==lookup.get(row.id).group)throw Error("Invalid trial record");
    if(row.track==="frozen" && row.status==="OK")decode(JSON.stringify(row.answer));
  }
  if(cmd==="score"){
    const scores=rows.map(r=>grade(r,lookup.get(r.id),gold[r.id],sources));
    const counts=plan.cases*plan.arms.length*plan.repeat;
    print({planned_trials:counts,recorded_trials:rows.length,missing_trials:counts-rows.length,
      unfinished_trials:rows.filter(r=>r.status==="IN_PROGRESS").length,
      by_arm:Object.fromEntries(plan.arms.map(a=>{
        const observed=scores.filter(x=>x.arm===a),planned=plan.cases*plan.repeat;
        return [a,{planned_trials:planned,missing_trials:planned-observed.length,...aggregate(observed)}];
      })),
      paired_short_answer:plan.track==="frozen"?Object.fromEntries([["E","A"],["B","A"],["D","B"],["E","D"],["F","E"]].map(([a,b])=>[a+"-"+b,paired(scores,a,b)])):null});
  }else{
    const out=args[0];if(!out)throw Error("Specify new blind review directory");
    if(plan.track!=="frozen")throw Error("Blind grading requires a frozen quality cohort");
    fs.mkdirSync(out,{mode:0o700});
    const items=[],key=[];
    for(let i=rows.length-1;i>0;i--){const j=randomInt(i+1);[rows[i],rows[j]]=[rows[j],rows[i]];}
    for(const row of rows.filter(r=>r.track==="frozen")){
      const id=randomUUID(),c=lookup.get(row.id);
      key.push({blind_id:id,id:c.id,group:c.group,rep:row.rep,arm:row.arm,delivery_failed:row.status!=="OK"});
      items.push({blind_id:id,packet:taskPacket(c),rubric:gold[c.id].rubric,expected:gold[c.id],
        answer:row.status==="OK"?row.answer:null,delivery_failed:row.status!=="OK",
        usefulness:null,...Object.fromEntries(Object.keys(rubrics).map(k=>[k,null])),notes:""});
    }
    fs.writeFileSync(path.join(out,"examiner-key.json"),JSON.stringify(key),{mode:0o600});
    fs.writeFileSync(path.join(out,"review-sheet.json"),JSON.stringify({reviewer:"",rubrics,items},null,2),{mode:0o600});
    print({items:items.length,share_with_graders:"review-sheet.json"});
  }
}
