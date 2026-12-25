"""步骤3：表格线定网格 + 列内 y 聚类定课程。
不依赖 OCR 认对节次数字，改用图像里的表格线，鲁棒得多。"""
from rapidocr_onnxruntime import RapidOCR
import json, re, cv2, numpy as np
from PIL import Image, ImageDraw

IMG = "tests/ocr/out/timetable.png"
DAY_RE = re.compile(r"^星期[一二三四五六日天]$")
WEEK_RE = re.compile(r"[\d,\-－—~～]{1,12}周")
ROOM_HINT = re.compile(r"楼|室|馆|机房|区|厅|场|院|教\d|\d")

# 领域混淆修正：课表里"一/二/三"常被认成横杠或数字，只在地名/教室字段里替换
CONFUSE = {"—": "一", "–": "一", "－": "一", "-": "一", "—_": "一"}

def fix_place(t):
    if not t:
        return t
    if re.match(r"^教", t) or re.search(r"楼|室|馆|机房|厅|场", t):
        for k, v in CONFUSE.items():
            t = t.replace(k, v)
    return t

img_cv = cv2.imread(IMG)
gray = cv2.cvtColor(img_cv, cv2.COLOR_BGR2GRAY)
bw = cv2.adaptiveThreshold(gray, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY_INV, 15, 10)
hw = max(40, gray.shape[1] // 20)
horiz = cv2.morphologyEx(bw, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (hw, 1)))
vert = cv2.morphologyEx(bw, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (1, max(40, gray.shape[0] // 25))))

def peaks(mask, axis, ratio):
    proj = mask.sum(axis=axis) / 255.0
    idx = np.where(proj > proj.max() * ratio)[0]
    if len(idx) == 0:
        return []
    groups, cur = [], [idx[0]]
    for v in idx[1:]:
        if v - cur[-1] <= 3:
            cur.append(v)
        else:
            groups.append(int(np.mean(cur))); cur = [v]
    groups.append(int(np.mean(cur)))
    return groups

h_lines = peaks(horiz, 1, 0.35)   # 横线 y
v_lines = peaks(vert, 0, 0.35)    # 竖线 x
print(f"检出横线 {len(h_lines)} 条: {h_lines[:6]}...")
print(f"检出竖线 {len(v_lines)} 条: {v_lines[:6]}...")

engine = RapidOCR()
res, _ = engine(IMG)
items = []
for box, text, score in res:
    xs = [p[0] for p in box]; ys = [p[1] for p in box]
    items.append({"text": text.strip(), "score": float(score),
                  "cx": (min(xs) + max(xs)) / 2, "cy": (min(ys) + max(ys)) / 2,
                  "x": min(xs), "y": min(ys), "x2": max(xs), "y2": max(ys)})

days = sorted([i for i in items if DAY_RE.match(i["text"])], key=lambda i: i["cx"])
head_cy = np.mean([d["cy"] for d in days]) if days else h_lines[1]

# 列：优先用竖线；竖线不足则用表头中心
if len(v_lines) >= 5:
    col_edges = v_lines
else:
    col_edges = [d["cx"] - 70 for d in days] + [days[-1]["cx"] + 70]
print(f"列边界 {len(col_edges)-1} 个: {[round(c) for c in col_edges]}")

# 行：从表头文字中心之后的"第一条"横线开始（表头字体常略溢出格子，
# 不能用文字底部当阈值，否则会把表头底线一起误删，导致行号整体偏移一格）
body = [y for y in h_lines if y > head_cy]
if len(body) < 3:
    body = h_lines[2:]
row_edges = body
print(f"节次行边界 {len(row_edges)-1} 个")

def col_of(x):
    for i in range(len(col_edges) - 1):
        if col_edges[i] <= x < col_edges[i + 1]:
            return i
    return None

# 各列内的文字，按 y 聚类成课程组
courses = []
for ci in range(1, len(col_edges) - 1):
    seq = sorted([i for i in items
                  if col_of(i["cx"]) == ci and i["cy"] > head_cy + 15 and not DAY_RE.match(i["text"])],
                 key=lambda i: i["cy"])
    if not seq:
        continue
    heights = [i["y2"] - i["y"] for i in seq]
    gap_th = np.median(heights) * 1.1
    groups, cur = [], [seq[0]]
    for it in seq[1:]:
        if it["y"] - cur[-1]["y2"] <= gap_th:
            cur.append(it)
        else:
            groups.append(cur); cur = [it]
    groups.append(cur)
    for g in groups:
        txt = [l["text"] for l in g]
        weeks = next((t for t in txt if WEEK_RE.search(t)), "")
        room = next((t for t in txt if t != weeks and ROOM_HINT.search(t)), "")
        rest = [t for t in txt if t != weeks and t != room]
        if not rest:
            continue
        # 连堂课的文字在两行间垂直居中，锚点会压在行边界上；
        # 因此用文字顶部定起始行、底部定结束行，而不是用中心。
        row_start = next((k for k in range(len(row_edges) - 1)
                          if row_edges[k] <= g[0]["y"] + 2 < row_edges[k + 1]), 0)
        row_end = next((k for k in range(len(row_edges) - 1)
                        if row_edges[k] <= g[-1]["y2"] - 2 < row_edges[k + 1]), row_start)
        courses.append({"col": ci - 1, "rowStart": row_start, "rowEnd": row_end, "raw": txt,
                        "name": rest[0], "teacher": rest[1] if len(rest) > 1 else "",
                        "room": fix_place(room), "weeks": weeks})

truth = json.load(open("tests/ocr/out/truth.json", encoding="utf-8"))
print(f"\n共识别 {len(courses)} 门\n")
print(f"{'识别':<50}{'真值'}")
print("-" * 108)
ok = 0
used = set()
for co in courses:
    match = next((t for t in truth if t["name"] == co["name"]), None)
    if match and id(match) not in used:
        used.add(id(match))
        same = (match["col"] == co["col"] and match["rowStart"] == co["rowStart"]
                and match["teacher"] == co["teacher"] and match["room"] == co["room"]
                and match["weeks"] == co["weeks"])
        ok += same
        exp = f"{match['name']}/{match['teacher']}/{match['room']}/{match['weeks']} C{match['col']}R{match['rowStart']}"
        got = f"{co['name']}/{co['teacher']}/{co['room']}/{co['weeks']} C{co['col']}R{co['rowStart']}"
        print(f"{'OK ' if same else '>> '}{got:<48}{exp}")
    else:
        print(f">> {'/'.join([co['name'], co['teacher'], co['room'], co['weeks']]):<48}(未匹配真值) 原行: {co['raw']}")

print(f"\n四字段全对 {ok}/{len(truth)}")

pil = Image.open(IMG).convert("RGB"); d = ImageDraw.Draw(pil)
for x in col_edges: d.line([(x, row_edges[0]), (x, row_edges[-1])], fill=(210, 40, 40), width=2)
for y in row_edges: d.line([(col_edges[0], y), (col_edges[-1], y)], fill=(210, 40, 40), width=2)
for it in items:
    if it["cx"] < col_edges[0] or it["cx"] > col_edges[-1]: continue
    if it["cy"] < row_edges[0] or it["cy"] > row_edges[-1]: continue
    r = 5
    d.ellipse([it["cx"] - r, it["cy"] - r, it["cx"] + r, it["cy"] + r], fill=(20, 110, 210), outline=(255, 255, 255))
pil.save("tests/ocr/out/grid_lines.png")
print("已输出 grid_lines.png（红线=表格线推出的网格，蓝点=每个文本块的归位点）")
