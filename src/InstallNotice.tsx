import {useRef,useState} from 'react';
import {configureOfflineShell,OfflineShellError} from './offline-shell.ts';
export function InstallNotice(){
 const [busy,setBusy]=useState(false),[status,setStatus]=useState(''),pending=useRef(false);
 const change=async(enable:boolean)=>{if(pending.current)return;pending.current=true;setBusy(true);setStatus('');try{const active=await configureOfflineShell(enable);setStatus(active?'현재 코드 버전의 고정 안내와 정적 파일 캐시를 켰습니다. 실제 기기 설치·인증 성공은 별도 확인입니다.':'정적 안내 캐시와 등록을 해제했습니다. 관측 기록과 서버 설정은 바꾸지 않았습니다.');}catch(error){setStatus(error instanceof OfflineShellError?error.message:'설정 결과를 확인하지 못했습니다. 연결과 최신 화면을 확인한 뒤 수동으로 다시 시도하세요.');}finally{pending.current=false;setBusy(false);}};
 return <details className="install-notice"><summary>모바일 설치와 오프라인 안내</summary><p>지원되는 브라우저의 앱 설치·홈 화면 추가 메뉴를 사용할 수 있습니다. 이 화면은 기기 설치·로그인·통신망 전환 성공을 확인하지 않습니다.</p><p>선택하면 고정된 연결 안내와 현재 버전의 정적 코드·아이콘만 제한 캐시합니다. API·SSE·작업 내용·인증 페이지는 저장하지 않습니다. 통신이 끊긴 채 다시 열면 저장된 활동 대신 고정 안내를 보여 주고, 연결 복귀 후 최신 권한과 기록을 새로 확인합니다.</p><button type="button" disabled={busy} onClick={()=>void change(true)}>정적 안내 캐시 켜기</button><button type="button" disabled={busy} onClick={()=>void change(false)}>캐시 끄기·등록 해제</button>{status&&<p role="status">{status}</p>}</details>;
}
