// 用真实 OCR 输出 + 真实线坐标驱动前端算法，确认 JS 移植与 Python 版本结论一致
const fs = require('fs');
const path = require('path');

const root = 'D:/matlabcode/ScheduleAndroid';
global.window = {};
eval(fs.readFileSync(path.join(root, 'app/src/main/assets/grid-rebuild.js'), 'utf8'));

const raw = JSON.parse(fs.readFileSync(path.join(root, 'tests/ocr/out/ocr_raw.json'), 'utf8'));
const truth = JSON.parse(fs.readFileSync(path.join(root, 'tests/ocr/out/truth.json'), 'utf8'));

const payload = {
  ok: true, width: 1280, height: 1760,
  image: '',
  lines: raw.map(r => ({ t: r.text, l: r.x, tp: r.y, r: r.x2, b: r.y2 }))
};
const det = {
  h: [50, 100, 236, 373, 510, 645, 783, 919, 1056, 1193, 1330, 1465, 1603, 1739],
  v: [20, 170, 324, 481, 636, 792, 948, 1104, 1259]
};

const res = window.GridRebuild.build(payload, det);
console.log(`输入 ${payload.lines.length} 个文本块 -> 输出 ${res.courses.length} 门课\n`);

let ok = 0;
res.courses.forEach(c => {
  const t = truth.find(x => x.name === c.name);
  const same = t && t.col === c.day && t.rowStart === c.start - 1 && t.end === undefined
    && t.teacher === c.teacher && t.room === c.room && t.weeks === c.weeks;
  if (same) ok++;
  const show = `${c.name}/${c.teacher}/${c.room}/${c.weeks} 周${c.day + 1} 第${c.start}-${c.end}节`;
  console.log(`${same ? 'OK ' : '>> '}${show}${t ? '' : '   (未匹配)'}`);
});

console.log(`\n四字段 + 星期 + 起始节次全对: ${ok}/${truth.length}`);
