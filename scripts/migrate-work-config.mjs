// Run before removing legacy workProjectIds: node --import tsx scripts/migrate-work-config.mjs
import { readFile } from 'node:fs/promises';
import { migrateWorkMappings } from '../server/config.ts';
const config=JSON.parse(await readFile('config/projects.json','utf8'));
console.log('Local Work mappings: '+await migrateWorkMappings(config));
