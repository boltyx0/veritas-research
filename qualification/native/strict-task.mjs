// Qualification-only adapter. The operator pins the installed verifier directory in an exact Bash rule.
import fs from "node:fs";
import path from "node:path";
import {randomUUID} from "node:crypto";
import {pathToFileURL} from "node:url";

const [operation,scripts,...extra]=process.argv.slice(2);
try {
  if(extra.length || !path.isAbsolute(scripts) || !["digest","finish"].includes(operation))throw Error("Expected digest|finish INSTALLED_SCRIPT_DIRECTORY");
  const from=name=>import(pathToFileURL(path.join(scripts,name)).href);
  const {readJSON,boundedRead,utf8,sha}=await from("io.mjs");
  const {verify,packet}=await from("verify.mjs");
  const {answer,coverage}=await from("coverage.mjs");
  const ledger=readJSON("ledger.json");
  if(operation==="digest"){
    console.log(JSON.stringify({review_digest:packet(ledger).review_digest}));
  }else{
    if(!fs.lstatSync("captures").isDirectory())throw Error("Expected local capture directory");
    const checked=verify(ledger,fs.realpathSync("captures"));
    if(checked.mechanical!=="PASS")throw Error(checked.issues.join("\n").slice(0,1200));
    const text=answer(ledger,checked),binding=coverage(ledger,checked,text);
    if(binding.format!=="answer" || binding.answer_sha256!==sha(text))throw Error("Rendered answer failed coverage");
    // Publish complete bytes without overwriting existing content or following an output symlink.
    const temp=".veritas-answer-"+randomUUID();
    fs.writeFileSync(temp,text,{flag:"wx",mode:0o600});
    try{
      try{fs.linkSync(temp,"answer.txt");}catch(e){if(e.code!=="EEXIST")throw e;}
      if(utf8(boundedRead("answer.txt"))!==text)throw Error("Existing answer differs; retained without replacement");
    }finally{fs.unlinkSync(temp);}
    console.log(JSON.stringify({mechanical:checked.mechanical,quotes_checked:checked.quotes_checked,
      ledger_sha256:checked.ledger_sha256,answer_sha256:binding.answer_sha256,boundary:binding.boundary,
      format:binding.format,file:"answer.txt",semantic_entailment:binding.semantic_entailment}));
  }
}catch(e){
  let hint;
  if(/^\$\.claims\[\d+\]\.type unknown enumeration$/.test(e.message)){
    const schema=JSON.parse(fs.readFileSync(path.join(scripts,"../schemas/ledger-1.0.json"),"utf8"));
    hint="Allowed claim types: "+schema.properties.claims.items.properties.type.enum.join(", ");
  }else if(e.message==="Interpretation labeled established")hint="Inspect the claim type and state in ledger.json. An inference must not be SUPPORTED. For an evidence-supported inference, use INFERENCE and record your matching review. See guide/references/ledger.md inside the task.";
  else if(e.message==="Invalid section")hint="Use the line field for line numbers. A section locator requires an actual captured heading.";
  else if(e.message==="Missing contradiction disposition")hint="Inspect each against link and record the disposition of genuinely contrary evidence.";
  process.stderr.write(JSON.stringify({mechanical:"FAIL",error:e.message.slice(0,1200),hint})+"\n");
  process.exitCode=2;
}
