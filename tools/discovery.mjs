// Check actual session inventory with no authentication and no usable research tools.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
const plugin=fileURLToPath(new URL("../plugins/veritas-research",import.meta.url));
const src=path.join(plugin,"skills","research");
const meta=JSON.parse(fs.readFileSync(path.join(plugin,".claude-plugin/plugin.json")));
const archive=fileURLToPath(new URL("../dist/"+meta.name+"-"+meta.version+".zip",import.meta.url));
const rows=[];
for(const kind of ["plugin-dir",...(fs.existsSync(archive)?["plugin-zip"]:[]),"user-skill","project-skill"]){
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-discovery-"));
  try{
    const project=path.join(temp,"project"),conf=path.join(temp,"config");
    fs.mkdirSync(project);fs.mkdirSync(conf);
    const args=["--strict-mcp-config","--no-session-persistence","--permission-mode","dontAsk","--permission-prompts","none",
      "--output-format","stream-json","--verbose","--tools",""];
    if(kind.startsWith("plugin-"))args.push("--bare","--plugin-dir",kind==="plugin-dir"?plugin:archive);
    else {
      const target=kind==="project-skill"?path.join(project,".claude","skills","research"):path.join(conf,"skills","research");
      fs.cpSync(src,target,{recursive:true});
    }
    const name=kind.startsWith("plugin-")?"veritas-research:research":"research";
    args.push("-p","/"+name+" quick What date is stated in this supplied note: 2024-01-01?");
    const env={HOME:temp,USERPROFILE:temp,CLAUDE_CONFIG_DIR:conf,CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:"1",ANTHROPIC_BASE_URL:"http://127.0.0.1:1"};
    for(const k of ["PATH","Path","SystemRoot","WINDIR","ComSpec","PATHEXT","TEMP","TMP","TMPDIR"])if(process.env[k])env[k]=process.env[k];
    const start=performance.now();
    const run=spawnSync("claude",args,{cwd:project,env,encoding:"utf8",timeout:20000,windowsHide:true});
    const events=(run.stdout??"").trim().split("\n").filter(Boolean).map(line=>JSON.parse(line));
    const inventory=events.find(e=>e.type==="system" && e.subtype==="init");
    const seen=inventory?.skills?.includes(name) && inventory?.slash_commands?.includes(name);
    rows.push({kind,name,skill_and_command_discovered:!!seen,exit:run.status,response:events.find(e=>e.type==="result")?.result??null,elapsed_ms:Math.round(performance.now()-start)});
    if(!seen)process.exitCode=1;
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
console.log(JSON.stringify(rows,null,2));
