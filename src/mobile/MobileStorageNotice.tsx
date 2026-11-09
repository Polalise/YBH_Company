import type {Snapshot} from '../../shared/contracts.ts';
import {storageNotice} from '../observer-health-view.ts';
export function MobileStorageNotice({snapshot}:{snapshot:Snapshot|null|undefined}){
 const notice=storageNotice(snapshot);
 if(!notice)return null;
 return <p className={notice.level==='alert'?'mo-notice mo-error':'mo-notice'} role={notice.level}>{notice.text}</p>;
}
