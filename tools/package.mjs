import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
const repo=fileURLToPath(new URL("../",import.meta.url)),plugin=path.join(repo,"plugins/veritas-research");
const meta=JSON.parse(fs.readFileSync(path.join(plugin,".claude-plugin/plugin.json")));
const dist=path.join(repo,"dist"),name=meta.name+"-"+meta.version+".zip",dst=path.join(dist,name);
const verifyOnly=process.argv[2]==="--verify";
if(process.argv.length>(verifyOnly?3:2))throw Error("Use package.mjs [--verify]");
if(verifyOnly && (!fs.existsSync(dst) || !fs.existsSync(dst+".sha256")))throw Error("Verification requires an existing ZIP and checksum");
const tool=["bsdtar","tar"].find(t=>spawnSync(t,["--version"],{encoding:"utf8"}).stdout?.includes("bsdtar"));
if(!tool)throw Error("Building a ZIP requires bsdtar (the tar command on recent Windows and macOS); directory installation needs no archive tool");
fs.mkdirSync(dist,{recursive:true});
const stage=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-package-"));
function files(rel=""){
  return fs.readdirSync(path.join(plugin,rel),{withFileTypes:true}).flatMap(e=>{
    const f=rel?rel+"/"+e.name:e.name;
    if(e.isDirectory())return files(f);
    if(!e.isFile())throw Error("Only regular files may be packaged");
    return [f];
  });
}
function tar(...args){
  const p=spawnSync(tool,args,{cwd:stage,windowsHide:true,maxBuffer:4194304});
  if(p.status!==0)throw Error(p.stderr?.toString()??"Archive tool failed");
  return p.stdout;
}
try{
  const entries=files().sort();
  for(const f of entries){
    const copy=path.join(stage,f);
    fs.mkdirSync(path.dirname(copy),{recursive:true});
    fs.copyFileSync(path.join(plugin,f),copy);
    fs.chmodSync(copy,0o644);fs.utimesSync(copy,946684800,946684800);
  }
  const exists=fs.existsSync(dst);
  if(!exists)tar("--format","zip","-cf",name,...entries);
  const archive=exists?dst:path.join(stage,name);
  const members=tar("-tf",archive).toString().trimEnd().split(/\r?\n/);
  if(JSON.stringify(entries)!==JSON.stringify(members))throw Error("Archive inventory mismatch");
  for(const f of entries)if(!tar("-xOf",archive,f).equals(fs.readFileSync(path.join(plugin,f))))throw Error("Packaged content differs: "+f);
  const bytes=fs.readFileSync(archive),hash=createHash("sha256").update(bytes).digest("hex");
  const checksum=hash+"  "+name+"\n",sidecar=dst+".sha256";
  if(fs.existsSync(sidecar) && fs.readFileSync(sidecar,"utf8").replaceAll("\r\n","\n")!==checksum)
    throw Error("Archive checksum disagrees with existing sidecar; preserve and investigate the mismatch");
  if(!exists)fs.copyFileSync(archive,dst,fs.constants.COPYFILE_EXCL);
  if(!verifyOnly && !fs.existsSync(sidecar))fs.writeFileSync(sidecar,checksum,{flag:"wx"});
  console.log(JSON.stringify({archive:name,files:entries.length,sha256:hash}));
}finally{fs.rmSync(stage,{recursive:true,force:true});}
