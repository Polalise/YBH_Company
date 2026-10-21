import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdir,writeFile,access } from 'node:fs/promises';
import path from 'node:path';
import { homedir } from 'node:os';
const base=path.resolve('output/live-probe');await mkdir(base,{recursive:true});
const bin=path.join(process.env.APPDATA||path.join(homedir(),'AppData','Roaming'),'npm/node_modules/@openai/codex/bin/codex.js');await access(bin);
const resuming=process.argv.includes('--resume');
let prompt=`This is an explicitly user-authorized live Codex observer verification. Follow applicable instructions. Do not alter any existing repository files, settings, git state or other chats. Do not delegate. Do not start builds, servers, browsers, or external integrations. Use the existing configured model and authentication.
Perform these actions sequentially, as separate tool calls (never batch them):
1. Read the first 12 lines of README.md using a simple Get-Content command with no pipeline, semicolon or extra command.
2. Run Start-Sleep -Seconds 8 as its own command.
3. Use apply_patch to create ONLY ${base.replaceAll('\\','/')}/probe-note.txt containing exactly "DevSpace Office live probe" on one line. This new disposable file is the only permitted edit; the directory already exists. If it exists, change only that file to add a line "verified".
4. Run Start-Sleep -Seconds 8 as its own command.
5. Read that disposable file with a simple Get-Content command, separately from all waits.
6. If an update_plan tool is available, record a small completed verification plan with read/edit/command steps. Do not create a plan file.
7. Run Start-Sleep -Seconds 8 as its own command.
8. Run a harmless command that deliberately exits with code 7; this failure is expected and is a probe, not a broken project. Do not retry it.
9. Read the disposable file one final time, then return a very short action summary. Do not delete the file; the parent will manage it.
This run must stop after these actions; no further tasks, scheduling, installation or autonomous work.`;
const suffix=resuming?'resume-':'';let existingId;
if(resuming){const {readFile}=await import('node:fs/promises');existingId=JSON.parse(await readFile(path.join(base,'session.json'),'utf8')).id;prompt=`This is the same user-authorized observer verification. Prior probe actions are superseded; do not repeat the old nine-step sequence. Do not delegate or change repository files. Perform only these five sequential separate calls, no parallel calls: (1) Get-Content README.md -TotalCount 3; (2) Start-Sleep -Seconds 8; (3) apply_patch to append "resume verified" to the existing disposable file ${base.replaceAll('\\','/')}/probe-note.txt, changing no other file; (4) Start-Sleep -Seconds 8; (5) Get-Content README.md -TotalCount 3. Then immediately give a one-sentence final response. No scheduling, extra checks, cleanup or work.`;}
await writeFile(path.join(base,suffix+'prompt.txt'),prompt);
const cliArgs=['exec','--json','-C','F:/DevSpace/Loop_for_ybh','--sandbox','workspace-write','--add-dir',base,...(resuming?['resume',existingId,'-']:['-'])];
const child=spawn(process.execPath,[bin,...cliArgs],{stdio:['pipe','pipe','pipe'],windowsHide:true});
const raw=createWriteStream(path.join(base,suffix+'runtime.jsonl')),err=createWriteStream(path.join(base,suffix+'stderr.log'));child.stderr.pipe(err);let pending='';let id;
child.stdout.on('data',chunk=>{raw.write(chunk);pending+=chunk.toString();let at;while((at=pending.indexOf('\n'))>=0){const line=pending.slice(0,at);pending=pending.slice(at+1);try{const e=JSON.parse(line);if(e.type==='thread.started'){id=e.thread_id;void writeFile(path.join(base,'session.json'),JSON.stringify({id,pid:child.pid,startedAt:new Date().toISOString()}));console.log('Probe session:',id);}else if(e.type==='item.started'||e.type==='item.completed'){if(['command_execution','file_change','plan'].includes(e.item?.type))console.log(e.type,e.item.type,e.item.exit_code??'');}else if(e.type==='error'||e.type==='turn.failed'){console.log('Probe runtime error:',e.error?.message||e.message||e.type);}}catch{}}});
child.stdin.end(prompt);let timedOut=false;const timeout=setTimeout(()=>{timedOut=true;console.log('Probe time budget reached; stopping owned process.');child.kill();},resuming?150000:180000);
child.on('exit',async code=>{clearTimeout(timeout);raw.end();err.end();await writeFile(path.join(base,suffix+'completion.json'),JSON.stringify({id,code,timedOut,endedAt:new Date().toISOString()}));console.log('Probe exit:',code);process.exitCode=typeof code==='number'?code:124;});
