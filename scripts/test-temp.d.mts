export const historyDirectoryName: 'history';
export const historyGroupKeyLength: 50;
export const historyRunPrefix: 'run-';
export const windowsHistoryTempLimit: 128;

export function historyRunPathLength(root: string): number;
export function directoryIdentity(directory: string): string;
export function ensureDirectory(directory: string): void;
export function testTempRoot(): string;
export function tempEnvironment(directory: string): { TEMP: string; TMP: string; TMPDIR: string };
export function windowsAndroidTestTempRoot(): string;
