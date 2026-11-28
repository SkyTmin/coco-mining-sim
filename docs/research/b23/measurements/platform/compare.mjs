// Usage: node compare.mjs FOLDER_WITH_PLATFORM_JSON OUTPUT.json
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const [directory, output] = process.argv.slice(2);
if (!directory || !output) throw Error('Pass an input directory and an output report');

const labels = ['linux', 'macos', 'windows'];
const nativeOS = { linux: 'linux', macos: 'darwin', windows: 'win32' };
const control = 'd6ebb3145d47d6bed85b088ec30b0b2faa82da6f';
// SHA-256 of JSON.stringify([id, clip, frame, golden] rows), in the 41-golden protocol order.
const planDigest = 'de22b6ed1359843ec55bf038d6d73ed2f2410abd850bc0197389efde03e7cd8f';
const lockDigest = '9f1b8bb6fabebb239b937ee16b84c3c7478c2a92e60cd352cb636f83202362e6';
const slots = 287;
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const key = row => JSON.stringify(row.slice(0, 3));

function loadRun(label) {
  const file = join(directory, label + '.json');
  try {
    const run = JSON.parse(readFileSync(file, 'utf8'));
    if (!run || typeof run !== 'object' || Array.isArray(run)) throw Error('Expected a JSON object');
    return run;
  } catch (error) {
    return { runner: label, status: existsSync(file) ? 'invalid-report' : 'missing-report',
      errors: [{stage: 'delivery', detail: String(error)}] };
  }
}

function inspectRun(run, label) {
  const plan = Array.isArray(run.expected) ? run.expected : [];
  const trustedPlan = run.control === control && run.planSha256 === planDigest &&
    plan.length === slots && digest(plan) === planDigest;
  const expected = new Map(trustedPlan ? plan.map(row => [key(row), row[3]]) : []);
  const validInputs = expected.size === slots && run.runner === label && run.os === nativeOS[label] &&
    run.node === 'v22.14.0' && run.lockSha256 === lockDigest && /^[0-9a-f]{64}$/.test(run.samplerSha256);
  const rows = Array.isArray(run.actual) ? run.actual : [];
  const seen = new Set(), conflicts = new Set(), values = new Map();
  let duplicates = 0, outside = 0, malformed = 0;
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 4 || typeof row[0] !== 'string' ||
        typeof row[1] !== 'string' || !Number.isSafeInteger(row[2]) || row[2] < 0 ||
        typeof row[3] !== 'string' || !/^[0-9a-f]{10}$/.test(row[3])) {
      malformed++;
      continue;
    }
    const address = key(row);
    if (!expected.has(address)) {
      outside++;
      continue;
    }
    if (seen.has(address)) {
      duplicates++;
      if (values.get(address) !== row[3]) {
        conflicts.add(address);
        values.delete(address);
      }
      continue;
    }
    seen.add(address);
    values.set(address, row[3]);
  }
  const complete = validInputs && rows.length === slots && values.size === slots &&
    duplicates === 0 && outside === 0 && malformed === 0;
  const coverage = {trustedPlan, validInputs, complete, rows: rows.length, uniquePlanned: seen.size,
    usable: values.size, missing: trustedPlan ? slots - seen.size : null, duplicates, conflicts: conflicts.size,
    outside, malformed, matchesGolden: [...values].filter(([k, hash]) => expected.get(k) === hash).length};
  return {values, coverage};
}

function compare(labelA, labelB) {
  const a = inspections[labelA], b = inspections[labelB];
  const sameInputs = a.coverage.validInputs && b.coverage.validInputs &&
    runs[labelA].samplerSha256 === runs[labelB].samplerSha256;
  let compared = 0, differences = 0;
  const examples = [];
  if (sameInputs) for (const [address, left] of a.values) {
    if (!b.values.has(address)) continue;
    compared++;
    const right = b.values.get(address);
    if (left !== right) {
      differences++;
      if (examples.length < 16) examples.push([...JSON.parse(address), left, right]);
    }
  }
  let conclusion = 'not-comparable';
  if (compared > 0) {
    if (!a.coverage.complete || !b.coverage.complete) conclusion = 'partial';
    else conclusion = differences ? 'different' : 'identical';
  }
  return {runners: [labelA,labelB], sameInputs, compared, matching: compared - differences,
    differences, examples, conclusion};
}

const runs = Object.fromEntries(labels.map(label => [label, loadRun(label)]));
const inspections = Object.fromEntries(labels.map(label => [label, inspectRun(runs[label], label)]));
const coverage = Object.fromEntries(labels.map(label => [label, inspections[label].coverage]));
const pairs = labels.flatMap((label, index) => labels.slice(index + 1).map(other => compare(label, other)));
mkdirSync(dirname(output), {recursive: true});
writeFileSync(output, JSON.stringify({schema: 2, pairs, coverage, runs}) + '\n');
console.log('B25_PLATFORM_PAIRS ' + JSON.stringify(pairs));
for (const label of labels) {
  console.log(label, runs[label].status, JSON.stringify(coverage[label]));
}
