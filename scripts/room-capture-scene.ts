import {renderStudies as renderV1} from './room-studies-scene.ts';
import {renderStudies as renderV2} from './room-studies-v2-scene.ts';
Object.assign(window,{renderRoomCapture:async()=>{
 const response=await fetch('/__room/snapshot');if(!response.ok)throw Error('Owned proposal unavailable');
 const snapshot=await response.json();if(snapshot.version==='v1')return renderV1(snapshot.studies);if(snapshot.version==='v2')return renderV2(snapshot.studies);throw Error('Owned proposal version refused');
}});
