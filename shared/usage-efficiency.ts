export interface ToolEfficiency {
  provider: 'codex' | 'claude';
  tool: string;
  requests: number;
  succeeded: number;
  failed: number;
  unknown: number;
}

export interface ModelEfficiency {
  provider: 'codex' | 'claude';
  model: string;
  evidence: 'assistant-response' | 'turn-context';
  count: number;
}

export interface UsageEfficiency {
  tools: ToolEfficiency[];
  models: ModelEfficiency[];
  toolWindowLimited: boolean;
  modelWindowLimited: boolean;
  modelStorageLimited: boolean;
  toolNamesLimited: boolean;
  modelNamesLimited: boolean;
  excludedToolRequests: number;
  excludedModelRecords: number;
  modelLabelChanges: Record<'codex' | 'claude', number>;
}
