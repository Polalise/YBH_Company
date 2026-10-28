import type {Store} from './store.ts';
export function activeMeeting(store:Store):string|undefined {
 if(!store.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='office_meetings'").get())return;
 return (store.db.prepare("SELECT id FROM office_meetings WHERE state IN ('running','cancelling','unconfirmed') LIMIT 1").get() as {id:string}|undefined)?.id;
}
