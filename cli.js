#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const { inspect, stamp, defaults } = require('./cutcue.js');

function main(args) {
  const options = {};
  const files = [];
  let json = false, strict = false;
  for (const arg of args) {
    if (arg === '--json') json = true;
    else if (arg === '--strict') strict = true;
    else if (arg === '--help') {
      console.log('node cli.js [--json] [--strict] [--maxChars=18] [--maxLines=2] [--minMs=600] [--maxMs=7000] FILE.srt ...');
      return 0;
    } else if (arg.startsWith('--')) {
      const [key, value] = arg.slice(2).split('=');
      if (!Object.hasOwn(defaults, key) || !/^\d+$/.test(value) || arg.split('=').length !== 2)
        throw new Error('Invalid option: ' + arg);
      options[key] = Number(value);
    } else files.push(arg);
  }
  if (!files.length) throw new Error('Missing input. Run node cli.js --help');
  const reports = files.map(file => {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file));
    const { limits, cues, issues } = inspect(text, options);
    return { file, limits, count: cues.length, issues };
  });
  if (json) console.log(JSON.stringify(reports, null, 2));
  else for (const r of reports) {
    console.log('%s: %d cues, %d findings', r.file, r.count, r.issues.length);
    for (const i of r.issues)
      console.log('  L%d %s %s %s %s', i.line, i.start === null ? '-' : stamp(i.start), i.level, i.code, i.detail ?? '');
  }
  return Number(reports.some(r => r.issues.some(i => strict || i.level === 'error')));
}

try { process.exitCode = main(process.argv.slice(2)); }
catch (e) { console.error(e.message); process.exitCode = 2; }
