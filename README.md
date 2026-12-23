# CutCue · 离线字幕检查

CutCue checks UTF-8 SRT files for timing conflicts, reading time and line length. Open `index.html` locally in a modern browser, or run `node cli.js --json examples/demo.srt` with Node.js 20+. No install, server or account required. Click a finding to select its source line and seek a local video. The interface is in Chinese. Reports omit subtitle text.

![CutCue offline editor with one overlap and two readability warnings](preview.png)

## 用一条字幕试试

1. 下载并解压仓库，双击 `index.html`。Windows 上推荐使用当前版 Chrome 或 Edge。
2. 点击第一条红色提示。示例第二条从 3.250 秒开始，上一条直到 3.500 秒才结束，两条重叠 250 毫秒。
3. 把第一条结尾改为 `00:00:03,250`。红色错误随即消失。再对照 [修订版](examples/clean.srt) 调整第三条时长和第四条换行。
4. 打开自己的 SRT，按需关联本地视频。点击问题可定位原文，有开始时间的条目还能跳转视频。修改后点「另存 SRT 副本」。

文件只在本地处理。关闭或刷新页面会丢失编辑内容。输出为 UTF-8，换行可能被规范化。视频解码取决于浏览器。工具检查文本和时间轴，不识别语音或自动判定口播是否对齐。

## 批量检查

无需安装依赖。使用 Node.js 20 或以上版本。

```sh
node cli.js examples/clean.srt
node cli.js --json examples/demo.srt examples/clean.srt
node cli.js --strict --maxChars=16 --maxLines=2 --minMs=700 --maxMs=6500 examples/clean.srt
node --test test/cutcue.test.js
```

退出码 0 表示无错误，1 表示有错误或严格模式下有提醒，2 表示读取、编码或参数错误。示例 demo.srt 故意保留错误，退出码为 1。命令行 JSON 包含传入的文件路径，分享报告前请检查路径是否敏感。

## 检查规则

|代码|含义|级别|
|---|---|---|
|NO_CUES / TIMING / RANGE / EMPTY|文件为空、时间格式错误、时间区间无效、缺少正文|错误|
|ORDER / OVERLAP|时间倒序、区间重叠。相邻字幕可共用边界|错误|
|INDEX / SEPARATOR|编号不连续、正文出现箭头可能漏了空行|提醒|
|SHORT / LONG|默认少于 600 毫秒或超过 7000 毫秒|提醒|
|WIDTH / LINES|默认单行超过 18 个字符或单条超过两行|提醒|

默认值可调。时间码格式为 `HH:MM:SS,mmm --> HH:MM:SS,mmm`，不支持附加定位参数。字符按 Unicode 字素簇计数，忽略常见 i、b、u、font 标签和首尾空白。字数不能代替实际像素宽度。多轨双语字幕可能有意重叠，请人工复核。

## 作为模块调用

```js
const { inspect } = require('./cutcue.js');
const { issues } = inspect('1\n00:00:00,000 --> 00:00:00,400\n早安', { minMs: 600 });
console.log(issues[0]); // SHORT, detail = 400
```

`line` 从 1 开始，`start` 是毫秒或 null。时间冲突的 `detail` 指向关联字幕的行号。模块的 `cues` 包含原文，导出报告只保留计数、规则和问题。

## 反馈与贡献

请用虚构的最短样例、期望结果和实际结果提交 Issue。请勿上传客户原片、私人字幕或账号信息。修改规则时请在 test 目录加入回归测试，并确认浏览器和 CLI 仍共用同一套规则。

[MIT License](LICENSE)
