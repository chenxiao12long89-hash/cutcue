// Shared by the local HTML page and the Node CLI. All times are integer milliseconds.
'use strict';

const CutCue = (() => {
  const defaults = Object.freeze({ minMs: 600, maxMs: 7000, maxChars: 18, maxLines: 2 });
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  const timing = /^(\d{2,}):([0-5]\d):([0-5]\d),(\d{3})[ \t]*-->[ \t]*(\d{2,}):([0-5]\d):([0-5]\d),(\d{3})$/;

  function toMs([h, m, s, ms]) {
    return ((Number(h) * 60 + Number(m)) * 60 + Number(s)) * 1000 + Number(ms);
  }

  function stamp(time) {
    const pad = n => String(n).padStart(2, '0');
    return pad(Math.floor(time / 3600000)) + ':' + pad(Math.floor(time / 60000) % 60)
      + ':' + pad(Math.floor(time / 1000) % 60) + ',' + String(time % 1000).padStart(3, '0');
  }

  function visibleLength(line) {
    const plain = line.replace(/<\/?(?:i|b|u|font(?:\s+[^>]*)?)>/gi, '').trim();
    return Array.from(segmenter.segment(plain)).length;
  }

  function inspect(source, options = {}) {
    const limits = { ...defaults, ...options };
    for (const [key, value] of Object.entries(limits)) {
      if (!Object.hasOwn(defaults, key) || !Number.isSafeInteger(value) || value < 1)
        throw new RangeError('Invalid setting: ' + key);
    }
    if (limits.minMs > limits.maxMs) throw new RangeError('minMs > maxMs');
    const lines = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
    const cues = [], issues = [];
    const flag = (cue, code, detail = null, level = 'error') =>
      issues.push({ line: cue.line, start: cue.start, code, detail, level });

    let block = 0, cursor = 0, previous = null;
    while (cursor < lines.length) {
      if (!lines[cursor].trim()) { cursor++; continue; }
      const first = cursor;
      while (cursor < lines.length && lines[cursor].trim()) cursor++;
      const raw = lines.slice(first, cursor);
      const cue = { line: first + 1, start: null };
      const hasId = /^\d+$/.test(raw[0].trim());
      block++;
      if (hasId) raw.shift();
      const match = timing.exec((raw.shift() || '').trim());
      if (!match || !Number.isSafeInteger(toMs(match.slice(1, 5))) ||
          !Number.isSafeInteger(toMs(match.slice(5)))) {
        flag(cue, 'TIMING');
        continue;
      }
      cue.start = toMs(match.slice(1, 5));
      cue.end = toMs(match.slice(5));
      cue.text = raw.join('\n');
      if (!hasId || Number(lines[first]) !== block) flag(cue, 'INDEX', block, 'warn');
      if (cue.end <= cue.start) { flag(cue, 'RANGE'); continue; }
      if (!raw.some(visibleLength)) flag(cue, 'EMPTY');
      if (raw.some(line => line.includes('-->'))) flag(cue, 'SEPARATOR', null, 'warn');
      if (previous && cue.start < previous.start) flag(cue, 'ORDER', previous.line);
      previous = cue;
      const duration = cue.end - cue.start;
      if (duration < limits.minMs) flag(cue, 'SHORT', duration, 'warn');
      if (duration > limits.maxMs) flag(cue, 'LONG', duration, 'warn');
      if (raw.length > limits.maxLines) flag(cue, 'LINES', raw.length, 'warn');
      const width = raw.reduce((max, line) => Math.max(max, visibleLength(line)), 0);
      if (width > limits.maxChars) flag(cue, 'WIDTH', width, 'warn');
      cues.push(cue);
    }
    if (!block) flag({ line: 1, start: null }, 'NO_CUES');

    // Keep the furthest end, so a short nested cue cannot mask another overlap.
    let covering = null;
    for (const cue of [...cues].sort((a, b) => a.start - b.start)) {
      if (covering && cue.start < covering.end) flag(cue, 'OVERLAP', covering.line);
      if (!covering || cue.end > covering.end) covering = cue;
    }
    issues.sort((a, b) => a.line - b.line);
    return { limits, cues, issues };
  }
  return Object.freeze({ inspect, stamp, defaults });
})();

if (typeof module !== 'undefined' && module.exports) module.exports = CutCue;
