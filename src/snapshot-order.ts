type RefreshReceipt={generation:number;request:number};
// Local receipt order, independent of event seq/board revision: state-only SSE
// updates can keep both counters, and a restarted server can begin below them.
export class SnapshotOrder{
  private generation=0;
  private request=0;
  received(){this.generation++;}
  invalidate(){this.received();this.request++;}
  beginRefresh():RefreshReceipt{return {generation:this.generation,request:++this.request};}
  acceptRefresh(receipt:RefreshReceipt){
    if(receipt.generation!==this.generation||receipt.request!==this.request)return false;
    this.received();return true;
  }
}
