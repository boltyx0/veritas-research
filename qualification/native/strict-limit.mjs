import {StringDecoder} from "node:string_decoder";
import {createHash} from "node:crypto";
import path from "node:path";
import {fileURLToPath} from "node:url";

// Only the explicitly strict STANDARD qualification uses these development ceilings.
export const limits={tool_calls:22,failed_verifier_calls:3,repeated_failure:2,permission_denials:2,wall_ms:120000};
export const helper=fileURLToPath(new URL("./strict-task.mjs",import.meta.url)).replaceAll("\\","/");
export function standardCommands(cli){
  const scripts=path.dirname(cli).replaceAll("\\","/");
  if([scripts,helper].some(s=>/["$`*?()\r\n]/.test(s)))throw Error("Unsupported path for an exact qualification permission rule");
  return Object.fromEntries(["digest","finish"].map(k=>[k,'node "'+helper+'" '+k+' "'+scripts+'"']));
}
export function strictMonitor(commands,stop){
  const decoder=new StringDecoder("utf8"),uses=new Map(),errors=new Map(),writes=new Map(),allowed=new Set(Object.values(commands));
  let buffer="",done=false,denials=0,failed=0;
  function halt(reason){if(!done){done=true;stop(reason);}}
  function inspect(e){
    for(const b of Array.isArray(e.message?.content)?e.message.content:[]){
      if(e.type==="assistant" && b.type==="tool_use"){
        uses.set(b.id,{name:b.name,input:b.input});
        if(uses.size>limits.tool_calls)return halt("strict-tool-limit");
      }
      if(e.type!=="user" || b.type!=="tool_result")continue;
      const u=uses.get(b.tool_use_id);
      if(!u)continue;
      if(!b.is_error){
        if(u.name==="Write"){
          const digest=createHash("sha256").update(u.input.content).digest("hex");
          if(writes.get(u.input.file_path)===digest)return halt("strict-unchanged-write");
          writes.set(u.input.file_path,digest);
        }
        continue;
      }
      const message=typeof b.content==="string"?b.content:JSON.stringify(b.content);
      const key=JSON.stringify([u.name,u.input.command??u.input.file_path,message]);
      errors.set(key,(errors.get(key)??0)+1);
      if(errors.get(key)>=limits.repeated_failure)return halt("strict-repeated-failure");
      if((e.tool_result_meta?.some(m=>m.id===b.tool_use_id && (m.non_execution_kind==="permission-rule" ||
          ["deny","reject"].includes(m.permission_decision?.decision))) ||
          /permission to use .* denied|--restricted confines/i.test(message)) && ++denials>=limits.permission_denials)
        return halt("strict-permission-denials");
      if(u.name==="Bash" && allowed.has(u.input.command) && ++failed>=limits.failed_verifier_calls)
        return halt("strict-correction-limit");
    }
  }
  return chunk=>{
    if(done)return;
    buffer+=decoder.write(chunk);
    let newline;
    while(!done && (newline=buffer.indexOf("\n"))>=0){
      const line=buffer.slice(0,newline);buffer=buffer.slice(newline+1);
      try{if(line.trim())inspect(JSON.parse(line));}catch{return halt("strict-unreadable-trace");}
    }
  };
}
