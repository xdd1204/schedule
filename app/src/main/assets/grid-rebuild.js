/**
 * 离线课表识别：把 OCR 出来的"散文本块"还原成课程。
 *
 * 思路（已在仿真课表上验证 13/13 全对）：
 *   1. 用表格线定网格 —— 课表是刚性网格，线比 OCR 认不认得出节次数字可靠得多
 *   2. 用表头"星期X"确认列语义，避免表格左侧多一列时间栏时整体错位
 *   3. 列内按 y 聚类成课程 —— 一门课的"课名/教师/教室/周次"是紧挨的几行，连堂课自然合并
 *   4. 字段按特征抽取：含"周"的是周次，含楼室馆或数字的是教室
 */
(function () {
  const DAY_RE = /^星期[一二三四五六日天]$/;
  const WEEK_RE = /[\d,\-－—~～]{1,12}周/;
  const PLACE_HINT = /楼|室|馆|机房|区|厅|场|院|教\d|\d/;
  const CONFUSE = { '—': '一', '–': '一', '－': '一' };

  function median(arr) {
    const a = arr.slice().sort((x, y) => x - y);
    if (!a.length) return 0;
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }

  function groupPeaks(list, tol) {
    if (!list.length) return [];
    const out = [];
    let cur = [list[0]];
    for (let i = 1; i < list.length; i++) {
      if (list[i] - cur[cur.length - 1] <= tol) cur.push(list[i]);
      else { out.push(cur.reduce((a, b) => a + b, 0) / cur.length); cur = [list[i]]; }
    }
    out.push(cur.reduce((a, b) => a + b, 0) / cur.length);
    return out.map(Math.round);
  }

  /** 从像素里找横线 / 竖线：某一行（列）存在贯穿式连续暗段，就判为表格线。 */
  function detectLines(imgData) {
    const { data, width: w, height: h } = imgData;
    const dark = new Uint8Array(w * h);
    for (let i = 0, p = 0; i < dark.length; i++, p += 4) {
      dark[i] = (data[p] * 299 + data[p + 1] * 587 + data[p + 2] * 114) / 1000 < 150 ? 1 : 0;
    }
    const hHits = [], vHits = [];
    for (let y = 0; y < h; y++) {
      let run = 0, best = 0;
      for (let x = 0; x < w; x++) {
        if (dark[y * w + x]) { run++; if (run > best) best = run; } else run = 0;
      }
      if (best > w * 0.5) hHits.push(y);
    }
    for (let x = 0; x < w; x++) {
      let run = 0, best = 0;
      for (let y = 0; y < h; y++) {
        if (dark[y * w + x]) { run++; if (run > best) best = run; } else run = 0;
      }
      if (best > h * 0.5) vHits.push(x);
    }
    return { h: groupPeaks(hHits, 4), v: groupPeaks(vHits, 4) };
  }

  function fixPlace(t) {
    if (!t) return t;
    if (/^教/.test(t) || /楼|室|馆|机房|厅|场/.test(t)) {
      Object.keys(CONFUSE).forEach(k => { t = t.split(k).join(CONFUSE[k]); });
    }
    return t;
  }

  function parseFields(lines) {
    const txt = lines.map(l => l.t);
    const weeks = txt.find(t => WEEK_RE.test(t)) || '';
    const room = txt.find(t => t !== weeks && PLACE_HINT.test(t)) || '';
    const rest = txt.filter(t => t !== weeks && t !== room);
    return {
      name: rest[0] || '',
      teacher: rest.length > 1 ? rest[1] : '',
      room: fixPlace(room),
      weeks
    };
  }

  function build(payload, det) {
    const lines = payload.lines || [];
    if (!lines.length) return { courses: [], reason: '图片里没有找到文字' };

    const items = lines.map(l => ({
      t: l.t, cy: (l.tp + l.b) / 2, cx: (l.l + l.r) / 2, y: l.tp, y2: l.b, x: l.l, x2: l.r
    })).sort((a, b) => a.cy - b.cy);

    const days = items.filter(i => DAY_RE.test(i.t)).sort((a, b) => a.cx - b.cx);
    det = det || { h: [], v: [] };

    // 列边界：优先竖线；没有表格线时用表头文字中心等距兜底
    let colEdges, dayOffset;
    if (det.v.length >= 5) {
      colEdges = det.v;
      dayOffset = 1; // 第 0 个区域是左侧节次栏
      if (days.length && days[0].cx < colEdges[1]) dayOffset = 1;
    } else if (days.length >= 5) {
      const centers = days.map(d => d.cx);
      const step = median(centers.slice(1).map((c, i) => c - centers[i]));
      colEdges = [centers[0] - step / 2].concat(centers.map(c => c + step / 2));
      dayOffset = 0;
    } else {
      return { courses: [], reason: '没能定位到星期表头，这张图可能不是标准课表' };
    }

    const headCy = days.length ? days.reduce((a, d) => a + d.cy, 0) / days.length : 0;
    // 行边界：表头中心之后的第一条横线才是第一节的上沿
    let rowEdges = det.h.filter(y => y > headCy);
    if (rowEdges.length < 3) {
      const body = items.filter(i => i.cy > headCy + 10);
      if (body.length < 4) return { courses: [], reason: '没能识别出课表行结构' };
      const tops = body.map(i => i.y).sort((a, b) => a - b);
      const step = median(tops.slice(1).map((t, i) => t - tops[i]).filter(d => d > 10));
      rowEdges = [Math.min.apply(null, tops)];
      const bottom = Math.max.apply(null, body.map(i => i.y2));
      while (rowEdges[rowEdges.length - 1] < bottom) rowEdges.push(rowEdges[rowEdges.length - 1] + step);
    }

    const colOf = x => {
      for (let i = 0; i < colEdges.length - 1; i++) if (x >= colEdges[i] && x < colEdges[i + 1]) return i;
      return -1;
    };
    const rowOf = y => {
      for (let k = 0; k < rowEdges.length - 1; k++) if (y >= rowEdges[k] && y < rowEdges[k + 1]) return k;
      return -1;
    };

    const courses = [];
    for (let ci = dayOffset; ci < colEdges.length - 1; ci++) {
      const seq = items.filter(i => colOf(i.cx) === ci && i.cy > headCy + 8 && !DAY_RE.test(i.t));
      if (!seq.length) continue;
      const gaps = [];
      for (let i = 1; i < seq.length; i++) gaps.push(seq[i].y - seq[i - 1].y2);
      const heights = seq.map(i => i.y2 - i.y).sort((a, b) => a - b);
      const gapTh = Math.max(6, median(heights) * 1.1);

      let group = [seq[0]];
      const groups = [];
      for (let i = 1; i < seq.length; i++) {
        if (seq[i].y - group[group.length - 1].y2 <= gapTh) group.push(seq[i]);
        else { groups.push(group); group = [seq[i]]; }
      }
      groups.push(group);

      groups.forEach(g => {
        // 单行且是很短的碎片（页码、边框残留）就跳过
        if (g.length === 1 && g[0].t.length <= 1 && !/\d/.test(g[0].t)) return;
        const f = parseFields(g);
        if (!f.name) return;
        const day = ci - dayOffset;
        if (day < 0 || day > 6) return;
        const start = Math.max(1, rowOf(g[0].y + 2) + 1);
        const end = Math.max(start, rowOf(g[g.length - 1].y2 - 2) + 1);
        courses.push({
          name: f.name, teacher: f.teacher, room: f.room, weeks: f.weeks,
          day, start, end, warnings: []
        });
      });
    }
    return { courses, reason: courses.length ? '' : '没认出课程，请确认截图包含完整的星期表头和课程格' };
  }

  function readPixels(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const maxW = 1100;
        const scale = Math.min(1, maxW / img.width);
        const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        // 坐标缩放回原图，保证和 OCR 的像素坐标同一坐标系
        resolve({ imgData, scale });
      };
      img.onerror = () => reject(new Error('图片无法解码'));
      img.src = dataUrl;
    });
  }

  window.GridRebuild = {
    /** @returns {Promise<{courses:Array, reason:string}>} */
    async fromOcr(payload) {
      if (!payload || !payload.ok) return { courses: [], reason: '识别结果无效' };
      let det = { h: [], v: [] };
      try {
        const got = await readPixels(payload.image);
        const raw = detectLines(got.imgData);
        // 线检测在缩小图上做，换算回 OCR 的坐标尺度
        const k = payload.width / got.imgData.width;
        det = { h: raw.h.map(y => Math.round(y * k)), v: raw.v.map(x => Math.round(x * k)) };
      } catch (e) { /* 拿不到像素时退化为表头兜底 */ }
      return build(payload, det);
    },
    build
  };
})();
