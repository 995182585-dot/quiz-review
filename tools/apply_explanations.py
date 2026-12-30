"""将分批生成的解析合并进题库 JSON。

用法：py tools/apply_explanations.py
"""

import json
import os
import statistics

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BANK = os.path.join(ROOT, "public", "banks", "network-interconnect-2026f.json")
EXP_DIR = os.path.join(ROOT, "tools", "explanations")

PARTS = [
    "output-single-a.json",
    "output-single-b.json",
    "output-multiple-case.json",
    "output-judge.json",
    "output-blank-short.json",
]

with open(BANK, encoding="utf-8") as fh:
    bank = json.load(fh)

explanations = {}
for name in PARTS:
    path = os.path.join(EXP_DIR, name)
    with open(path, encoding="utf-8") as fh:
        data = json.load(fh)
    overlap = set(explanations) & set(data)
    if overlap:
        raise SystemExit(f"{name} 与其他分片存在重复 id：{sorted(overlap)[:5]}")
    explanations.update(data)
    print(f"{name}: {len(data)} 条")

ids = {question["id"] for question in bank["questions"]}
blank_ids = sorted(ids - set(explanations))
extra_ids = sorted(set(explanations) - ids)
if blank_ids:
    raise SystemExit(f"缺少解析：{len(blank_ids)} 条，例如 {blank_ids[:8]}")
if extra_ids:
    raise SystemExit(f"存在多余解析：{len(extra_ids)} 条，例如 {extra_ids[:8]}")
print(f"覆盖率：{len(explanations)}/{len(ids)}")

by_type = {}
for question in bank["questions"]:
    text = explanations[question["id"]].strip()
    if len(text) < 60:
        raise SystemExit(f"解析过短：{question['id']}（{len(text)} 字）")
    question["explanation"] = text
    by_type.setdefault(question["type"], []).append(len(text))

for question_type, lengths in by_type.items():
    print(
        f"{question_type}: {len(lengths)} 条，最短 {min(lengths)} 字，"
        f"平均 {round(statistics.mean(lengths))} 字，最长 {max(lengths)} 字"
    )

with open(BANK, "w", encoding="utf-8") as fh:
    json.dump(bank, fh, ensure_ascii=False, indent=1)
    fh.write("\n")

print("已写回", BANK)
