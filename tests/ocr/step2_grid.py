"""步骤2：表头锚点网格重建 —— 用"星期一..日"的 x 和节次数字的 y 定义网格，
把散落的 OCR 框归位成课程，再与真值比对。"""
from rapidocr_onnxruntime import RapidOCR
import json, re, statistics
from PIL import Image, ImageDraw

engine = RapidOCR()
res, _ = engine("tests/ocr/out/timetable.png")
items = []
for box, text, score in res:
    xs = [p[0] for p in box]; ys = [p[1] for p in box]
    items.append({"text": text.strip(), "score": float(score),
                  "cx": (min(xs) + max(xs)) / 2, "cy": (min(ys) + max(ys)) / 2,
                  "x": min(xs), "y": min(ys), "x2": max(xs), "y2": max(ys)})

DAY_RE = re.compile(r"^星期[一二三四五六日天]$")
days = sorted([i for i in items if DAY_RE.match(i["text"])], key=lambda i: i["cx"])
print(f"表头锚点 {len(days)} 个: {[d['text'] for d in days]}")

if len(days) < 5:
    raise SystemExit("表头不足，无法重建")

head_y = statistics.mean(d["cy"] for d in days)
col_centers = [d["cx"] for d in days]
col_w = [col_centers[i + 1] - col_centers[i] for i in range(len(col_centers) - 1)]
step = statistics.median(col_w)
# 少识别出表头时按等间距补齐
if len(col_centers) < 7:
    while len(col_centers) < 7:
        col_centers.append(col_centers[-1] + step)
col_centers.sort()

left_limit = col_centers[0] - step * 0.6
nums = [i for i in items if i["x2"] < left_limit and re.fullmatch(r"\d{1,2}", i["text"])]
nums.sort(key=lambda i: i["cy"])
print(f"节次锚点 {len(nums)} 个: {[n['text'] for n in nums]}")

row_centers = [n["cy"] for n in nums]
if len(row_centers) >= 2:
    row_step = statistics.median([row_centers[k + 1] - row_centers[k] for k in range(len(row_centers) - 1)])
else:
    row_step = (Image.open("tests/ocr/out/timetable.png").height - head_y) / 12
while len(row_centers) < 12:
    row_centers.append(row_centers[-1] + row_step)

col_bounds = [col_centers[0] - step / 2] + [col_centers[i] + step / 2 for i in range(len(col_centers))]
row_bounds = [row_centers[0] - row_step / 2] + [row_centers[i] + row_step / 2 for i in range(len(row_centers))]

def locate(cx, cy):
    c = r = None
    for i in range(len(col_bounds) - 1):
        if col_bounds[i] <= cx < col_bounds[i + 1]:
            c = i
    for i in range(len(row_bounds) - 1):
        if row_bounds[i] <= cy < row_bounds[i + 1]:
            r = i
    return c, r

cells = {}
for it in items:
    if DAY_RE.match(it["text"]) or it["cy"] < head_y + 20:
        continue
    if it["x2"] < left_limit:
        continue
    c, r = locate(it["cx"], it["cy"])
    if c is None or r is None:
        continue
    cells.setdefault((c, r), []).append(it)

for k in cells:
    cells[k].sort(key=lambda i: i["y"])

print(f"归位成功 {len(cells)} 个单元格\n")

WEEK_RE = re.compile(r"[\d,\-－—~～]+周")
ROOM_HINT = re.compile(r"楼|室|馆|机房|区|院|厅|场")

def parse(lines):
    txt = [l["text"] for l in lines]
    weeks = next((t for t in txt if WEEK_RE.search(t)), "")
    room = next((t for t in txt if t != weeks and ROOM_HINT.search(t)), "")
    rest = [t for t in txt if t != weeks and t != room]
    name = rest[0] if rest else ""
    teacher = rest[1] if len(rest) > 1 else ""
    return name, teacher, room, weeks

# 合并同一列上下相邻、内容连续的格子 -> 成连堂课
courses = []
for (c, r), lines in sorted(cells.items()):
    name, teacher, room, weeks = parse(lines)
    if not name:
        continue
    if courses and courses[-1]["col"] == c and courses[-1]["rowEnd"] == r - 1 \
       and courses[-1]["name"] == name and courses[-1]["room"] == room:
        courses[-1]["rowEnd"] = r
    else:
        courses.append({"col": c, "rowStart": r, "rowEnd": r,
                        "name": name, "teacher": teacher, "room": room, "weeks": weeks})

truth = json.load(open("tests/ocr/out/truth.json", encoding="utf-8"))
print(f"{'识别结果':<46} {'真值'}")
print("-" * 100)
ok = 0
for i, co in enumerate(courses):
    got = f"{co['name']}/{co['teacher']}/{co['room']}/{co['weeks']} C{co['col']}R{co['rowStart']}-{co['rowEnd']}"
    tt = truth[i] if i < len(truth) else None
    exp = f"{tt['name']}/{tt['teacher']}/{tt['room']}/{tt['weeks']} C{tt['col']}R{tt['rowStart']}-{tt['rowStart']+tt['span']-1}" if tt else "-"
    same = tt and co["name"] == tt["name"] and co["col"] == tt["col"] and co["rowStart"] == tt["rowStart"]
    ok += bool(same)
    print(f"{'OK ' if same else '>> '}{got:<44} {exp}")

print(f"\n完全匹配 {ok}/{len(truth)}   共输出 {len(courses)} 门")

# 可视化网格
img = Image.open("tests/ocr/out/timetable.png").convert("RGB")
d = ImageDraw.Draw(img)
for b in col_bounds:
    d.line([(b, row_bounds[0]), (b, row_bounds[-1])], fill=(220, 40, 40), width=2)
for b in row_bounds:
    d.line([(col_bounds[0], b), (col_bounds[-1], b)], fill=(220, 40, 40), width=2)
for (c, r), lines in cells.items():
    d.ellipse([col_centers[c] - 5, row_centers[r] - 5, col_centers[c] + 5, row_centers[r] + 5],
              fill=(30, 120, 220))
img.save("tests/ocr/out/grid_rebuild.png")
print("已输出 grid_rebuild.png（红线=推断网格，蓝点=归位点）")
