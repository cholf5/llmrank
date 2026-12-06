import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const dataFile = resolve('src/data/models.json');

if (!existsSync(dataFile)) {
  console.error('');
  console.error('Missing src/data/models.json.');
  console.error('The generated model snapshot is intentionally not committed.');
  console.error('Generate it first:');
  console.error('');
  console.error('  python3 scripts/sync_models.py');
  console.error('');
  process.exit(1);
}
