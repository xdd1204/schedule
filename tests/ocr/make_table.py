"""生成一张仿真教务系统课表截图，用于验证 OCR + 网格重建的可行性。"""
from PIL import Image, ImageDraw, ImageFont
import json, os

W, H = 1280, 1760
DAYS = ["星期一", "星期二", "星期三", "星期四", "星期五", "星期六", "星期日"]
COLS = len(DAYS)
ROWS = 12
LEFT_W = 150          # 左侧节次栏
HEADER_H = 80
CELL_W = (W - 40 - LEFT_W) / COLS
CELL_H = (H - 40 - HEADER_H) / ROWS
X0, Y0 = 20, 20

FONT = "C:/Windows/Fonts/msyh.ttc"
f_head = ImageFont.truetype(FONT, 30)
f_small = ImageFont.truetype(FONT, 24)
f_cell = ImageFont.truetype(FONT, 22)
f_title = ImageFont.truetype(FONT, 34)

# (col, start_row, span, 课名, 教师, 教室, 周次)
COURSES = [
    (0, 0, 2, "高等数学A", "张伟", "教三201", "1-16周"),
    (0, 4, 2, "毛泽东思想概论", "陈刚", "教一401", "1-12周"),
    (0, 8, 2, "心理健康教育", "黄勇", "教四205", "1-8周"),
    (1, 2, 2, "大学英语", "李娜", "外语楼302", "1-16周"),
    (1, 8, 2, "物理实验", "吴涛", "实验楼B", "3-14周"),
    (2, 0, 2, "概率论与数理统计", "周红", "教三108", "1-16周"),
    (2, 4, 2, "线性代数", "王强", "教二105", "1-8周"),
    (2, 8, 2, "形势与政策", "马丽", "教一102", "1-8周"),
    (3, 0, 2, "程序设计基础", "刘洋", "机房A区", "1-16周"),
    (3, 2, 2, "数据结构", "郑华", "机房C区", "1-16周"),
    (4, 2, 2, "大学物理", "孙立", "教二203", "1-16周"),
    (4, 6, 2, "体育", "赵敏", "体育馆", "1-16周"),
    (5, 0, 2, "艺术鉴赏", "林芳", "艺术楼101", "1-8周"),
]

TINTS = [(232, 241, 251), (225, 245, 238), (250, 238, 218), (252, 235, 235),
         (238, 237, 254), (234, 243, 222), (251, 234, 240)]

img = Image.new("RGB", (W, H), (255, 255, 255))
d = ImageDraw.Draw(img)
d.text((X0, 6), "2026-2027学年第一学期 课表", font=f_title, fill=(30, 30, 30))

top = Y0 + HEADER_H
d.rectangle([X0, Y0 + 30, W - 20, H - 20], outline=(120, 120, 120), width=2)
d.rectangle([X0, Y0 + 30, X0 + LEFT_W, top], fill=(242, 242, 242), outline=(120, 120, 120), width=1)
d.text((X0 + 26, Y0 + 48), "节次", font=f_head, fill=(40, 40, 40))

for c, day in enumerate(DAYS):
    x = X0 + LEFT_W + c * CELL_W
    d.rectangle([x, Y0 + 30, x + CELL_W, top], fill=(242, 242, 242), outline=(120, 120, 120), width=1)
    tw = d.textlength(day, font=f_head)
    d.text((x + (CELL_W - tw) / 2, Y0 + 48), day, font=f_head, fill=(40, 40, 40))

for r in range(ROWS):
    y = top + r * CELL_H
    d.rectangle([X0, y, X0 + LEFT_W, y + CELL_H], outline=(120, 120, 120), width=1)
    d.text((X0 + 30, y + CELL_H / 2 - 26), str(r + 1), font=f_head, fill=(60, 60, 60))
    for c in range(COLS):
        x = X0 + LEFT_W + c * CELL_W
        d.rectangle([x, y, x + CELL_W, y + CELL_H], outline=(150, 150, 150), width=1)

for i, (col, sr, span, name, teacher, room, weeks) in enumerate(COURSES):
    x = X0 + LEFT_W + col * CELL_W
    y = top + sr * CELL_H
    h = span * CELL_H
    tint = TINTS[i % len(TINTS)]
    d.rectangle([x + 1, y + 1, x + CELL_W - 1, y + h - 1], fill=tint, outline=(150, 150, 150), width=1)
    lines = [name, teacher, room, weeks]
    total = len(lines) * 28
    ty = y + (h - total) / 2
    for ln in lines:
        tw = d.textlength(ln, font=f_cell)
        if tw > CELL_W - 12:
            f2 = ImageFont.truetype(FONT, 18)
        else:
            f2 = f_cell
            tw = d.textlength(ln, font=f2)
        d.text((x + (CELL_W - tw) / 2, ty), ln, font=f2, fill=(45, 45, 45))
        ty += 28

os.makedirs("tests/ocr/out", exist_ok=True)
img.save("tests/ocr/out/timetable.png")
with open("tests/ocr/out/truth.json", "w", encoding="utf-8") as f:
    json.dump([{"col": c, "rowStart": s, "span": p, "name": n, "teacher": t, "room": rm, "weeks": w}
               for c, s, p, n, t, rm, w in COURSES], f, ensure_ascii=False, indent=1)
print("saved", img.size, "courses:", len(COURSES))
