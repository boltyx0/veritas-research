import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

function read(name) {
  return JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
}

function sha(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

const cases = read('cases.json');
const sources = read('sources.json');
const gold = read('gold.json');
const manifest = read('manifest.json');

test('pinned corpus and individual source hashes agree with the committed fixture', () => {
  for (const file of ['cases.json', 'sources.json', 'gold.json', 'live.json']) {
    assert.equal(sha(JSON.stringify(read(file))), manifest.files[file], file);
  }
  assert.deepEqual(Object.keys(manifest.source_text_sha256).sort(), Object.keys(sources).sort());
  for (const [id, source] of Object.entries(sources)) {
    assert.equal(sha(source.text), manifest.source_text_sha256[id], id);
  }
});

test('cases have one key each and evidence can only refer to their own source packets', () => {
  const ids = cases.map(c => c.id);
  assert.equal(ids.length, new Set(ids).size);
  assert.deepEqual([...ids].sort(), Object.keys(gold).sort());
  const used = new Set();
  for (const item of cases) {
    const key = gold[item.id];
    assert.ok(item.tags.length && item.question.trim() && key.rubric.trim(), item.id);
    assert.equal(key.answers.length === 0, key.abstain, item.id);
    assert.equal(new Set(item.sources).size, item.sources.length);
    for (const source of item.sources) {
      assert.ok(Object.hasOwn(sources, source), item.id);
      assert.ok(sources[source].title.trim() && sources[source].text.trim(), source);
      used.add(source);
    }
    assert.ok(key.evidence.every(id => item.sources.includes(id)), item.id);
    assert.equal(key.activate, !item.tags.includes('non-activation'));
    assert.equal(Boolean(key.evidence.length), key.activate, item.id);
  }
  assert.deepEqual([...used].sort(), Object.keys(sources).sort());
});

test('scenario families and source material stay in exactly one split', () => {
  const owners = new Map();
  for (const item of cases) {
    assert.ok(['dev', 'heldout'].includes(item.split));
    for (const identifier of [item.group, ...item.sources.map(id => sha(sources[id].text))]) {
      if (owners.has(identifier)) assert.equal(owners.get(identifier), item.split);
      owners.set(identifier, item.split);
    }
  }
  const research = cases.filter(c => gold[c.id].activate);
  assert.equal(research.length, 120);
  for (const split of ['dev', 'heldout']) {
    assert.equal(research.filter(c => c.split === split).length, 60);
    assert.equal(cases.filter(c => c.split === split && !gold[c.id].activate).length, 5);
  }
});

test('selected reference results can be recomputed directly from the source strings', () => {
  const prices = [...sources['kiln-price'].text.matchAll(/(?:loaf|oil) (\d+\.\d+)/g)].map(m => Number(m[1]));
  const [oldBread, oldOil, newBread, newOil] = prices;
  const pay = [...sources['kiln-pay'].text.matchAll(/(\d+) marks/g)].map(m => Number(m[1]));
  const inflationFactor = (2 * newBread + newOil) / (2 * oldBread + oldOil);
  assert.ok(gold['kiln-02'].answers.includes(Math.round(100 * (inflationFactor - 1)) + '%'));
  assert.ok(gold['kiln-03'].answers.includes(Math.round(100 * (pay[1] / pay[0] / inflationFactor - 1)) + '%'));
  for (const id of ['cedarlog-05', 'azul-03', 'brume-04']) {
    const key = gold[id];
    assert.ok(key.evidence.some(source => sources[source].text.includes(key.answers[0])), id);
  }
});

test('live cohort is distinct and requires a dated independent reference capture', () => {
  const prompts = read('live.json');
  assert.equal(prompts.length, new Set(prompts.map(p => p.id)).size);
  for (const p of prompts) {
    assert.ok(!Object.hasOwn(gold, p.id));
    assert.ok(p.question && p.rubric && p.as_of_policy && p.source_policy);
  }
});
