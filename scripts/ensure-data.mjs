import { existsSync, readFileSync } from 'node:fs';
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

function fail(reason) {
  console.error('');
  console.error(`Invalid src/data/models.json: ${reason}`);
  console.error('Regenerate it with: python3 scripts/sync_models.py');
  console.error('');
  process.exit(1);
}

let payload;
try {
  payload = JSON.parse(readFileSync(dataFile, 'utf8'));
} catch (error) {
  fail(`not valid JSON (${error.message})`);
}

if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
  fail('the top level must be an object');
}
if (!Array.isArray(payload.models)) {
  fail('models must be an array');
}
// Deliberately below sync_models.py's 300-model expectation: --allow-shrink is
// a legitimate way to ship a smaller snapshot, so only guard the hard floor.
if (payload.models.length < 100) {
  fail(`only ${payload.models.length} models (expected at least 100)`);
}
if (payload.counts?.models !== payload.models.length) {
  fail(`counts.models (${payload.counts?.models}) does not match models.length (${payload.models.length})`);
}
if (!payload.labs || typeof payload.labs !== 'object' || Array.isArray(payload.labs)) {
  fail('labs must be an object');
}
