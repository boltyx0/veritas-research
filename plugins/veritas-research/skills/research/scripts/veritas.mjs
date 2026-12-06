import fs from "node:fs";
import {randomUUID} from "node:crypto";
import {readJSON,boundedRead,canonical,sha,utf8,localPath} from "./io.mjs";
import {verify,report,packet} from "./verify.mjs";
import {answer,coverage,coveragePacket,recordReview} from "./coverage.mjs";

const [command,file,root,...extra]=process.argv.slice(2);
try {
  const coverageCommand=["coverage","coverage-packet","coverage-review"].includes(command);
  if(extra.length!==(command==="coverage-review"?2:coverageCommand?1:0)) throw Error("Unexpected number of arguments");
  if(command==="doctor" && !file && !root){
    console.log(canonical({node:process.version,local_verifier:true,web_retrieval:"host-dependent",separate_review:"host-dependent",network_calls:0}));
  } else if(command==="init" && file && root){
    const mode=file.toUpperCase();
    if(!["QUICK","STANDARD","DEEP","AUDIT","SOURCE-ONLY","OFFLINE"].includes(mode) || [...root].length>16384 || !root.trim())throw Error("Invalid mode or question");
    const readings=Object.fromEntries(["tool_calls","elapsed_ms","model_calls","tokens","cost_usd"].map(k=>[k,null]));
    process.stdout.write(canonical({version:"1.0",session:{id:"S-"+randomUUID(),question:root,mode,
      as_of:new Date().toISOString().slice(0,10),assumptions:[],limitations:[],retention:"ephemeral",
      allowed_sources:[],budget:{limit:readings,used:readings}},sources:[],evidence:[],claims:[],calculations:[],reviews:[],contradictions:[],validation_history:[]}));
  } else if(command==="locate" && file && root){
    const bytes=boundedRead(file,1048576),content=utf8(bytes),passage=utf8(boundedRead(root,4*16384));
    if(!passage.trim() || [...passage].length>16384)throw Error("Expected a nonblank passage of at most 16384 code points");
    const start=content.indexOf(passage);
    if(start<0)throw Error("Passage absent from capture");
    if(content.indexOf(passage,start+1)>=0)throw Error("Ambiguous occurrence; supply a longer quotation");
    const prefix=content.slice(0,start),offset=[...prefix].length;
    process.stdout.write(canonical({sha256:sha(bytes),start:offset,end:offset+[...passage].length,line:prefix.split("\n").length,text:passage}));
  } else if(command==="hash" && file && !root) {
    const bytes=boundedRead(file,1048576);utf8(bytes);console.log(sha(bytes));
  } else if(["canonical","packet"].includes(command) && file && !root){
    const ledger=readJSON(file);
    console.log(canonical(command==="packet"?packet(ledger):ledger).trimEnd());
  } else if((["check","export","answer"].includes(command) || coverageCommand) && root){
    const ledger=readJSON(file);
    const result=verify(ledger,fs.realpathSync(localPath(root)));
    if(command==="check")process.stdout.write(canonical(result));
    else if(result.mechanical==="PASS"){
      if(coverageCommand){
        const submitted=utf8(boundedRead(extra[0]));
        const details=command==="coverage"?coverage(ledger,result,submitted):coveragePacket(ledger,result,submitted);
        const output=command==="coverage-review"?recordReview(details,readJSON(extra[1])):details;
        process.stdout.write(canonical(output));
        if(command==="coverage" && !details.format || output.contested?.length)process.exitCode=2;
      }else process.stdout.write(command==="answer"?answer(ledger,result):report(ledger,result));
    }
    else process.stderr.write(canonical(result));
    if(result.mechanical!=="PASS")process.exitCode=2;
  } else throw Error("Use doctor | init MODE QUESTION | locate CAPTURE QUOTE_FILE | hash FILE | canonical|packet LEDGER | check|export|answer LEDGER ROOT | coverage|coverage-packet LEDGER ROOT ANSWER_FILE | coverage-review LEDGER ROOT ANSWER_FILE REVIEW_JSON");
} catch(error){console.error(JSON.stringify({mechanical:"FAIL",error:error.message}));process.exitCode=2;}
