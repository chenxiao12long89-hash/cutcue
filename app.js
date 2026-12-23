'use strict';
const $ = id => document.getElementById(id);
const editor = document.querySelector('textarea');
const example = "1\n00:00:01,000 --> 00:00:03,500\n天还没亮，码头已经醒了。\n\n2\n00:00:03,250 --> 00:00:05,600\n第一班渡轮缓缓驶离岸边。\n\n3\n00:00:06,000 --> 00:00:06,380\n听，是汽笛声。\n\n4\n00:00:07,000 --> 00:00:11,000\n站在甲板上，可以看见整座城市在薄雾里慢慢显出轮廓。\n\n5\n00:00:12,200 --> 00:00:15,000\n过了江，正好赶上日出。\n";
const labels = {
  NO_CUES: () => '请添加字幕',
  TIMING: () => '时间码格式有误，示例见左侧示例文件',
  RANGE: () => '结束时间必须晚于开始时间',
  EMPTY: () => '缺少字幕文字',
  SEPARATOR: () => '疑似两条字幕之间缺少空行',
  INDEX: n => '序号缺失或不连续，建议改为 ' + n,
  ORDER: n => '开始时间早于第 ' + n + ' 行字幕',
  SHORT: n => '停留过短 · ' + n + ' 毫秒',
  LONG: n => '停留过长 · ' + n + ' 毫秒',
  WIDTH: n => '单行过长 · ' + n + ' 个字符',
  LINES: n => '行数过多 · ' + n + ' 行',
  OVERLAP: n => '与第 ' + n + ' 行字幕时间重叠'
};
let base = 'demo', dirty = false, report, movieURL;

function locate(issue, offset) {
  const end = editor.value.indexOf('\n', offset);
  editor.focus();
  editor.setSelectionRange(offset, end < 0 ? editor.value.length : end);
  editor.scrollTop = (issue.line - 1) * parseFloat(getComputedStyle(editor).lineHeight);
  const player = $('player');
  if (!player.hidden && issue.start !== null && player.readyState >= 1) {
    player.pause();
    player.currentTime = issue.start / 1000;
  }
}

function refresh() {
  const settings = Object.fromEntries(Object.keys(CutCue.defaults).map(k => [k, $(k).valueAsNumber]));
  $('list').replaceChildren();
  try {
    report = CutCue.inspect(editor.value, settings);
  } catch (e) {
    if (!(e instanceof RangeError)) throw e;
    report = null;
    $('report').disabled = true;
    $('errors').textContent = '请填正整数，最短时长不可大于最长时长';
    $('warnings').textContent = $('count').textContent = '';
    return;
  }
  $('report').disabled = false;
  const { issues, cues } = report;
  const errors = issues.filter(i => i.level === 'error').length;
  $('count').textContent = cues.length + ' 条可解析字幕';
  $('errors').textContent = errors + ' 项错误';
  $('warnings').textContent = (issues.length - errors) + ' 项提醒';
  if (!issues.length) $('list').textContent = '当前规则下未发现问题。';
  const offsets = [0];
  for (const match of editor.value.matchAll(/\n/g)) offsets.push(match.index + 1);
  for (const issue of issues) {
    const button = document.createElement('button');
    const title = document.createElement('strong');
    const meta = document.createElement('span');
    button.className = issue.level;
    title.textContent = labels[issue.code](issue.detail);
    meta.textContent = 'L' + issue.line + '   /   ' +
      (issue.start === null ? '—' : CutCue.stamp(issue.start)) + '   /   ' + issue.code;
    button.append(title, meta);
    button.onclick = () => locate(issue, offsets[issue.line - 1]);
    $('list').append(button);
  }
}

function load(text, name) {
  if (dirty && !confirm('当前修改会被替换，是否继续？')) return;
  dirty = false;
  $('error').textContent = '';
  editor.value = text;
  editor.scrollTop = 0;
  base = name ? name.replace(/\.srt$/i, '') : 'demo';
  $('file').textContent = name || '江上清晨 · 示例';
  refresh();
}

async function openFile(file) {
  if (!file) return;
  if (!/\.srt$/i.test(file.name)) {
    $('error').textContent = '请选择 .srt 文件。';
    return;
  }
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
    load(text, file.name);
  } catch {
    $('error').textContent = '无法读取，请先将文件转为 UTF-8 编码。';
  }
}

function download(text, suffix, type) {
  const a = document.createElement('a');
  a.download = base + suffix;
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

$('open').onclick = () => $('srt').click();
$('srt').onchange = e => { openFile(e.target.files[0]); e.target.value = ''; };
$('sample').onclick = () => load(example);
$('save').onclick = () => download(editor.value, '.edited.srt', 'text/plain;charset=utf-8');
$('report').onclick = () => {
  const { limits, cues, issues } = report;
  download(JSON.stringify({ limits, count: cues.length, issues }, null, 2), '.report.json', 'application/json');
};
$('openVideo').onclick = () => $('movie').click();
$('movie').onchange = e => {
  const file = e.target.files[0];
  if (!file) return;
  if (movieURL) URL.revokeObjectURL(movieURL);
  movieURL = URL.createObjectURL(file);
  $('error').textContent = '';
  $('player').hidden = false;
  $('player').src = movieURL;
  $('openVideo').textContent = '更换视频';
  e.target.value = '';
};
$('player').onerror = () => { $('error').textContent = '视频无法播放，请检查本机解码支持。'; };
editor.oninput = () => { dirty = true; $('file').textContent = base + ' · 编辑中'; refresh(); };
editor.ondragover = e => { e.preventDefault(); editor.classList.add('drag'); };
editor.ondragleave = () => editor.classList.remove('drag');
editor.ondrop = e => { e.preventDefault(); editor.ondragleave(); openFile(e.dataTransfer.files[0]); };
for (const key of Object.keys(CutCue.defaults)) $(key).oninput = refresh;
load(example);
