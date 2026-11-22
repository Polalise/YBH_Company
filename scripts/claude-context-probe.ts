import path from 'node:path';import {fileURLToPath} from 'node:url';import {runLegacySessionMetadata} from './session-context-probe.ts';
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await runLegacySessionMetadata('claude-context');
