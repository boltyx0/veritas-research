// The native Write tool is authorized using Edit(path) rules in Claude Code.
export function strictWriteRules(sources){
  return ["ledger.json","draft.json","answer.txt",...sources.map(s=>"captures/"+s.file)].map(f=>"Edit(./"+f+")");
}

// Register the reviewer's declared tool, but keep the isolated, inline-packet run file-blind.
export function reviewerPermissions(name){
  const permissions={blockReadsOutsideWorkingDirectories:true,deny:["Read(./**)","Read(//**)"]};
  return ["--tools","Agent,Read","--allowedTools","Agent("+name+")","--settings",JSON.stringify({permissions}),
    "--disallowedTools","Glob","Grep","Bash","PowerShell","Write","Edit","WebSearch","WebFetch","mcp__*"];
}
