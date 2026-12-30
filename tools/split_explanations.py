"""将题库拆分为多个解析生成任务，供分批生成解析使用。

用法：py tools/split_explanations.py
输出：tools/explanations/input-*.json
"""

import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BANK = os.path.join(ROOT, "public", "banks", "network-interconnect-2026f.json")
OUT_DIR = os.path.join(ROOT, "tools", "explanations")

with open(BANK, encoding="utf-8") as fh:
    bank = json.load(fh)
questions = bank["questions"]

by_type = {}
for question in questions:
    by_type.setdefault(question["type"], []).append(question)

groups = {
    "input-single-a.json": by_type.get("single", [])[:84],
    "input-single-b.json": by_type.get("single", [])[84:],
    "input-multiple-case.json": by_type.get("multiple", []) + by_type.get("case", []),
    "input-judge.json": by_type.get("judge", []),
    "input-blank-short.json": by_type.get("blank", []) + by_type.get("short", []),
}


def pack(question):
    data = {
        "id": question["id"],
        "type": question["type"],
        "chapter": question["chapter"],
        "stem": question["stem"],
        "options": [f"{option['key']}. {option['text']}" for option in question.get("options", [])],
        "answers": question.get("answers", []),
        "blankAnswers": question.get("blankAnswers", []),
        "judgeAnswer": question.get("judgeAnswer"),
        "referenceAnswer": question.get("referenceAnswer", ""),
        "status": question.get("status", "ok"),
        "images": question.get("images", []),
    }
    if question.get("duplicateOf"):
        data["duplicateOf"] = question["duplicateOf"]
    return data


os.makedirs(OUT_DIR, exist_ok=True)
total = 0
for filename, part in groups.items():
    path = os.path.join(OUT_DIR, filename)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump([pack(question) for question in part], fh, ensure_ascii=False, indent=1)
    total += len(part)
    first = part[0]["id"] if part else "-"
    last = part[-1]["id"] if part else "-"
    print(f"{filename}: {len(part)} 题 ({first} ~ {last})")

print("合计：", total)
