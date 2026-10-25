import type { DatabaseSync } from 'node:sqlite';

export interface MaintenanceStep { version:number; run:()=>boolean }
// A false result is incomplete (for example a busy WAL checkpoint), not a completed migration.
// Keep the caller's order explicit and stop before any later step on false or throw.
export function runMaintenance(db:DatabaseSync,steps:MaintenanceStep[]):boolean{
  if(steps.some((step,index)=>!Number.isSafeInteger(step.version)||step.version<1||index>0&&step.version<=steps[index-1].version))throw new Error('Maintenance steps must have increasing positive versions');
  let version=Number((db.prepare('PRAGMA user_version').get() as {user_version:number}).user_version);
  for(const step of steps){if(step.version<=version)continue;if(!step.run())return false;db.exec(`PRAGMA user_version=${step.version}`);version=step.version;}
  return true;
}
