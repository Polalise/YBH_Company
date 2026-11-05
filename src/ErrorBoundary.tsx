import { Component,type ErrorInfo,type ReactNode } from 'react';
import { initialErrorBoundaryState,stateFromError,type ErrorBoundaryState } from './error-boundary-state.ts';
type Props={children?:ReactNode;label?:string};
export function ErrorFallback({label,chunk,onRetry,onReload}:{label?:string;chunk:boolean;onRetry:()=>void;onReload:()=>void}){
  return <section className="error-boundary" role="alert">
    <h2>{label?`${label}을(를) 표시하지 못했습니다.`:'화면을 표시하지 못했습니다.'}</h2>
    <p>{chunk?'새 버전이 배포되어 화면 구성 파일을 불러오지 못했습니다. 새로고침하면 최신 화면으로 열립니다.':'일시적인 오류가 발생했습니다. 다시 시도해도 같은 문제가 반복되면 새로고침해 주세요.'}</p>
    <div className="error-boundary-actions"><button type="button" className="board-button" onClick={onRetry}>다시 시도</button>{chunk&&<button type="button" className="board-button" onClick={onReload}>새로고침</button>}</div>
  </section>;
}
export class ErrorBoundary extends Component<Props,ErrorBoundaryState>{
  state:ErrorBoundaryState=initialErrorBoundaryState;
  static getDerivedStateFromError(error:unknown):ErrorBoundaryState{return stateFromError(error);}
  componentDidCatch(error:unknown,info:ErrorInfo){console.error('[ErrorBoundary]',this.props.label||'root',error,info.componentStack);}
  retry=()=>this.setState(initialErrorBoundaryState);
  reload=()=>window.location.reload();
  render(){return this.state.failed?<ErrorFallback label={this.props.label} chunk={this.state.chunk} onRetry={this.retry} onReload={this.reload}/>:this.props.children;}
}
