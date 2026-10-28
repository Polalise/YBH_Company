import {setPreviewStudies,type Study} from '../office/room-design.ts';
import {invalidateLayouts} from '../office/layout.ts';
import {validateLayout} from './validation.ts';
import type {Asset} from '../office/assets.ts';
export function activatePreview(designs:Study[],assets:Asset[]){
 const report=validateLayout(designs,assets);if(report.issues.length)throw Error('검증 실패 · 이전 미리보기를 유지합니다.');
 setPreviewStudies(designs);invalidateLayouts();return report;
}
export function resetPreview(){setPreviewStudies(undefined);invalidateLayouts();}
