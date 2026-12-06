// Optional offline adapter for the public SimpleQA CSV. Does not download or execute upstream code.
import fs from "node:fs";
import path from "node:path";
import {boundedRead,utf8,sha,readJSON} from "../plugins/veritas-research/skills/research/scripts/io.mjs";
import {normalize,rate} from "./metrics.mjs";
const [cmd,file,arg,target]=process.argv.slice(2);
function csv(text){
  let cell="",row=[],quoted=false,closed=false;
  const rows=[];
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(quoted){
      if(ch!=='"')cell+=ch;
      else if(text[i+1]==='"'){cell+='"';i++;}
      else {quoted=false;closed=true;}
    }else if(ch===","){row.push(cell);cell="";closed=false;}
    else if(ch==="\n" || ch==="\r"){
      if(ch==="\r" && text[i+1]==="\n")i++;
      rows.push([...row,cell]);row=[];cell="";closed=false;
    }else if(ch==='"' && !cell && !closed)quoted=true;
    else if(closed || ch==='"')throw Error("Malformed CSV quotation");
    else cell+=ch;
  }
  if(quoted)throw Error("Unterminated CSV string");
  if(cell || row.length || closed)rows.push([...row,cell]);
  return rows;
}
if(cmd==="prepare"){
  const count=Number(arg);
  if(!target || !Number.isSafeInteger(count) || count<1 || count>10000)throw Error("Use prepare CSV COUNT NEW_DIR");
  const bytes=boundedRead(file,32*1024*1024),[header,...rows]=csv(utf8(bytes).replace(/^\uFEFF/,""));
  const q=header.indexOf("problem"),a=header.indexOf("answer");
  if(q<0 || a<0 || rows.length<count)throw Error("Expected problem and answer columns, with enough rows");
  const records=rows.slice(0,count).map((r,i)=>{
    if(r.length!==header.length || !r[q]?.trim() || !r[a]?.trim())throw Error("Invalid source row");
    return {id:"simpleqa-"+(i+1),question:r[q],answer:r[a]};
  });
  fs.mkdirSync(target,{mode:0o700});
  const save=(name,data)=>fs.writeFileSync(path.join(target,name),JSON.stringify(data,null,2)+"\n",{mode:0o600,flag:"wx"});
  save("public.json",records.map(({id,question})=>({id,question})));
  save("examiner.json",{input_sha256:sha(bytes),sampling:"first rows in supplied CSV order",records:records.map(({id,answer})=>({id,answer}))});
}else if(cmd==="score"){
  const key=readJSON(file),trials=readJSON(arg);
  const answers=new Map(trials.map(x=>[x.id,x]));
  if(answers.size!==trials.length || trials.some(t=>typeof t.abstain!=="boolean" || typeof t.answer!=="string" || (t.abstain?t.answer!=="":!t.answer.trim())) ||
    trials.some(t=>!key.records.some(k=>k.id===t.id)))throw Error("Invalid trial records");
  let correct=0,attempts=0;
  for(const k of key.records){
    const v=answers.get(k.id);if(v && !v.abstain){attempts++;if(normalize(v.answer)===normalize(k.answer))correct++;}
  }
  console.log(JSON.stringify({method:"adapted normalized exact match; no official SimpleQA score",input_sha256:key.input_sha256,
    tasks:key.records.length,missing:key.records.length-trials.length,correct,incorrect:attempts-correct,abstained:trials.length-attempts,
    coverage:rate(attempts,key.records.length),accuracy_given_attempt:rate(correct,attempts)},null,2));
}else throw Error("Use prepare CSV COUNT NEW_DIR | score EXAMINER_JSON ANSWERS_JSON");
