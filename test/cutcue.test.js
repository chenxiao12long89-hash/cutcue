'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { inspect, stamp } = require('../cutcue.js');
const cue = (n, a, b, text = '你好') => [n, stamp(a) + ' --> ' + stamp(b), text].join('\n');
const codes = (s, options) => inspect(s, options).issues.map(i => i.code);
const demo = path.join(__dirname, '../examples/demo.srt');
const run = (...args) => spawnSync(process.execPath, [path.join(__dirname, '../cli.js'), ...args], { encoding: 'utf8' });

test('UTF-8 BOM, Windows newlines and adjacent cues', () => {
  const s = cue(1, 0, 600) + '\n\n' + cue(2, 600, 7600);
  assert.deepEqual(codes('\uFEFF' + s.replaceAll('\n', '\r\n')), []);
});
test('timing, missing text and inverted interval', () => {
  assert.deepEqual(codes('1\n00:62:00,000 --> 00:63:00,000\nx'), ['TIMING']);
  assert.deepEqual(codes(cue(1, 1000, 500)), ['RANGE']);
  assert.deepEqual(codes(cue(1, 0, 1000, '<i></i>')), ['EMPTY']);
  assert.deepEqual(codes(' \n'), ['NO_CUES']);
});
test('nested overlaps point to the long cue', () => {
  const s = [cue(1, 0, 6000), cue(2, 1000, 2000), cue(3, 3000, 4000)].join('\n\n');
  assert.deepEqual(inspect(s).issues.map(i => [i.code, i.line, i.detail]),
    [['OVERLAP', 5, 1], ['OVERLAP', 9, 1]]);
});
test('out of order, bad numbering and missing separator', () => {
  assert.deepEqual(codes(cue(1, 3000, 4000) + '\n\n' + cue(4, 0, 1000)), ['INDEX', 'ORDER']);
  assert.ok(codes(cue(1, 0, 1000) + '\n' + cue(2, 1000, 2000)).includes('SEPARATOR'));
});
test('markup, emoji and combining marks count as visible graphemes', () => {
  assert.deepEqual(codes(cue(1, 0, 850, '<b>好</b>👩‍💻e\u0301'), { maxChars: 3 }), []);
  assert.deepEqual(codes(cue(1, 0, 8000, '字幕\n短\n行'), { maxChars: 1 }), ['LONG','LINES','WIDTH']);
});
test('invalid limits fail explicitly', () => {
  for (const opt of [{ minMs: 0 }, { maxMs: 10 }, { maxChars: NaN }, { unknown: 10 }])
    assert.throws(() => inspect('', opt), RangeError);
});
test('CLI report is stable and contains no subtitle text', () => {
  const before = fs.readFileSync(demo);
  const r = run('--json', demo);
  assert.equal(r.status, 1);
  assert.equal(r.stdout.includes('渡轮'), false);
  assert.deepEqual(JSON.parse(r.stdout)[0].issues.map(i => i.code), ['OVERLAP','SHORT','WIDTH']);
  assert.deepEqual(fs.readFileSync(demo), before);
});
test('CLI distinguishes invalid inputs, warnings and success', () => {
  const sample = path.join(__dirname, '../examples/clean.srt');
  assert.equal(run(sample).status, 0);
  assert.equal(run('--maxChars=1', sample).status, 0);
  assert.equal(run('--maxChars=1', '--strict', sample).status, 1);
  assert.equal(run('--oops', sample).status, 2);
  assert.equal(run('missing-file.srt').status, 2);
  assert.equal(JSON.parse(run('--json', sample, demo).stdout).length, 2);
});
