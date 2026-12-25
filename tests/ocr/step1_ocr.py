"""步骤1：跑 OCR，观察原始输出质量（框数量、文字准确度、耗时）。"""
from rapidocr_onnxruntime import RapidOCR
import json, time, sys

engine = RapidOCR()
t = time.time()
res, elapse = engine("tests/ocr/out/timetable.png")
cost = time.time() - t

print(f"引擎总耗时 {cost:.2f}s  纯推理 {elapse}")
print(f"检出文本块 {len(res)} 个\n")

items = []
for box, text, score in res:
    xs = [p[0] for p in box]; ys = [p[1] for p in box]
    items.append({"text": text, "score": round(float(score), 3),
                  "x": round(min(xs), 1), "y": round(min(ys), 1),
                  "x2": round(max(xs), 1), "y2": round(max(ys), 1)})

with open("tests/ocr/out/ocr_raw.json", "w", encoding="utf-8") as f:
    json.dump(items, f, ensure_ascii=False, indent=1)

low = [i for i in items if i["score"] < 0.9]
print(f"置信度 <0.9 的块：{len(low)} 个")
for i in low[:10]:
    print(f"  {i['score']} {i['text']}")

truth = json.load(open("tests/ocr/out/truth.json", encoding="utf-8"))
flat = "".join(i["text"] for i in items)
miss = [t_["name"] for t_ in truth if t_["name"] not in flat]
print(f"\n13 门课名中有 {len(truth)-len(miss)} 门被完整识别")
for m in miss:
    near = [i["text"] for i in items if any(ch in i["text"] for ch in m[:2])]
    print(f"  漏/错: {m}  相近: {near[:3]}")

print("\n前 12 个块：")
for i in items[:12]:
    print(f"  ({i['x']:>6.0f},{i['y']:>6.0f}) {i['text']}")
