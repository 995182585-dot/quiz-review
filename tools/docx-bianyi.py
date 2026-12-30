"""把《编译原理作业题目汇总.docx》解析成平台题库 JSON。

用法：py tools/docx-bianyi.py [题库.docx]
      DOCX=题库.docx py tools/docx-bianyi.py
      不传参数时默认读取仓库根目录下的 编译原理作业题目汇总.docx
输出：public/banks/compiler-principles-2026f.json（解析字段先沿用文档原文，稍后统一扩写）
"""

import json
import os
import re
import sys
import zipfile
from xml.etree import ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCX = os.environ.get("DOCX") or os.path.join(ROOT, "编译原理作业题目汇总.docx")
OUT = os.path.join(ROOT, "public", "banks", "compiler-principles-2026f.json")

NS = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}

GROUP_CHAPTER = {
    "编译原理第二章作业": (1, "文法与语言基础", 33),
    "编译原理第四章作业": (2, "语法分析", 29),
    "编译原理第五章作业": (3, "语义分析与属性文法", 7),
    "编译原理词法分析作业（截图补充）": (4, "词法分析与有限自动机", 31),
}

SECTION_TYPES = {"单选题": "single", "多选题": "multiple", "判断题": "judge", "填空题": "blank"}

BLANK_PATTERN = re.compile(r"[（(]\s*[）)]|_{2,}")

# 文档里个别填空题把选项直接写在题干末尾，或产生式排版有误，这里整理成干净题干
STEM_PATCHES = {
    "cp-blank-013": ("活前缀是____的前缀。", "右句型"),
    "cp-blank-022": ("正规文法转换成正规式，截图显示文法产生式为 A→x、A→y，正规式为____。", "A=x|y"),
}

TAG_RULES = [
    (("乔姆斯基", "0型", "1型", "2型", "3型", "文法分为"), "文法分类"),
    (("文法", "产生式", "终结符", "非终结符", "句型", "句子", "句柄", "推导"), "文法与推导"),
    (("正规式", "正规集", "正规文法", "闭包"), "正规式"),
    (("NFA", "DFA", "有限自动机", "状态转换图", "确定化", "子集"), "有限自动机"),
    (("词法", "单词", "扫描"), "词法分析"),
    (("语法分析", "FIRST", "FOLLOW", "SELECT", "LL", "LR", "优先分析", "递归下降", "预测分析", "自顶向下", "自底向上"), "语法分析"),
    (("属性", "语法制导", "语义", "翻译"), "语义分析与属性文法"),
    (("编译程序", "编译过程", "中间代码", "目标代码", "代码优化", "后缀式"), "编译过程"),
]


def read_paragraphs(path):
    root = ET.fromstring(zipfile.ZipFile(path).read("word/document.xml").decode("utf-8"))
    paragraphs = root.findall(".//w:body/w:p", NS)
    return ["".join(t.text or "" for t in p.findall(".//w:t", NS)) for p in paragraphs]


def clean(text):
    text = text.replace("\u3000", " ")
    text = re.sub(r"[ \t]+", " ", text).strip()
    return text


def parse_choice_answer(body):
    """选择题参考答案：支持“D. 3型文法”“BCD”“B、C”三种写法。"""
    compact = re.sub(r"[\s、,，]", "", body)
    if re.fullmatch(r"[A-H]+", compact):
        return list(compact)
    match = re.match(r"^([A-H]+)\s*[.．、)]", body)
    return list(match.group(1)) if match else []


def parse_blank_answer(body, blank_count):
    """填空题参考答案：按 、；逗号 拆分，优先匹配题干空位数。"""
    body = re.sub(r"^[A-H]\s*[.．、]\s*", "", body.strip())
    for pattern in (r"[；;、]", r"[；;]"):
        parts = [part.strip() for part in re.split(pattern, body) if part.strip()]
        if blank_count and len(parts) == blank_count:
            return parts
    return [body]


def tags_for(text):
    tags = []
    for keywords, tag in TAG_RULES:
        if any(keyword in text for keyword in keywords) and tag not in tags:
            tags.append(tag)
    return tags[:3] or ["综合"]


def main():
    global DOCX
    if len(sys.argv) > 1:
        DOCX = sys.argv[1]
    if not os.path.exists(DOCX):
        raise SystemExit("找不到 Word 文档：%s\n用法：py tools/docx-bianyi.py [题库.docx]" % DOCX)
    paragraphs = read_paragraphs(DOCX)
    trimmed = [clean(p) for p in paragraphs]

    questions = []
    group = None
    section_type = None
    section_title = ""
    counter = {}
    buffer = []  # 正在收集的题目块

    def flush():
        nonlocal buffer
        if not buffer:
            return
        stem_lines, options, answer_raw, explain = buffer, [], "", ""
        # 拆出选项 / 参考答案 / 解析
        stem_lines = []
        for line in buffer:
            if re.match(r"^[A-H][.、．]", line):
                options.append(line)
            elif line.startswith("参考答案"):
                answer_raw = line
            elif line.startswith("解析"):
                explain = line.split("：", 1)[1].strip() if "：" in line else ""
            else:
                stem_lines.append(line)
        buffer = []

        if not stem_lines or not answer_raw or group is None or section_type is None:
            return

        stem = "".join(stem_lines)
        chapter, chapter_name, _ = GROUP_CHAPTER[group]
        answer_text = answer_raw.split("：", 1)[1].strip() if "：" in answer_raw else ""

        item = {
            "type": section_type,
            "chapter": chapter,
            "tags": tags_for(stem),
            "stem": stem,
            "options": [],
            "answers": [],
            "answerSource": "explicit",
            "blankAnswers": [],
            "judgeAnswer": None,
            "referenceAnswer": answer_text,
            "explanation": explain,
            "images": [],
            "difficulty": 2,
            "status": "ok",
            "source": {"doc": "编译原理作业题目汇总.docx", "section": section_title, "paraIndex": len(questions)},
        }

        if section_type in ("single", "multiple"):
            for option in options:
                match = re.match(r"^([A-H])[.、．]\s*(.*)$", option)
                if match:
                    item["options"].append({"key": match.group(1), "text": clean(match.group(2))})
            letters = parse_choice_answer(answer_text)
            item["answers"] = letters
            if section_type == "single" and len(letters) != 1:
                item["status"] = "need-review"
            if section_type == "multiple" and len(letters) < 2:
                item["status"] = "need-review"
        elif section_type == "judge":
            item["judgeAnswer"] = "正确" if "正确" in answer_text else "错误"
            if "正确" not in answer_text and "错误" not in answer_text:
                item["status"] = "need-review"
            item["referenceAnswer"] = item["judgeAnswer"]
        else:  # blank
            blank_count = len(BLANK_PATTERN.findall(stem))
            item["stem"] = BLANK_PATTERN.sub("____", stem)
            groups = parse_blank_answer(answer_text, blank_count)
            item["blankAnswers"] = [[group] for group in groups]
            if blank_count != len(item["blankAnswers"]):
                item["status"] = "need-review"
                item["reviewReasons"] = [
                    f"题干空位 {blank_count} 个，参考答案拆出 {len(item['blankAnswers'])} 组，需人工确认"
                ]

        count = counter.get(section_type, 0) + 1
        counter[section_type] = count
        prefix = {"single": "single", "multiple": "multiple", "judge": "judge", "blank": "blank"}[section_type]
        item["id"] = f"cp-{prefix}-{count:03d}"
        if item["id"] in STEM_PATCHES:
            item["stem"], answer = STEM_PATCHES[item["id"]]
            item["blankAnswers"] = [[answer]]
        questions.append(item)

    for index, text in enumerate(trimmed):
        if not text:
            continue
        if text in GROUP_CHAPTER:
            flush()
            group = text
            continue
        if re.match(r"^[一二三四五六]、", text):
            flush()
            name = re.match(r"^[一二三四五六]、(.+?)（", text)
            section_label = name.group(1) if name else text
            section_type = SECTION_TYPES.get(section_label)
            section_title = f"{group} · {text}" if group else text
            continue
        if text.startswith("参考答案"):
            buffer.append(text)
            continue
        if text.startswith("解析"):
            buffer.append(text)
            flush()
            continue
        buffer.append(text)

    flush()

    bank = {
        "bankId": "compiler-principles-2026f",
        "subject": "编译原理",
        "term": "2026-2027-1",
        "version": "1.0.0",
        "updatedAt": "2026-12-30",
        "examBlueprint": {
            "totalScore": 100,
            "durationMinutes": 90,
            "sections": [
                {"type": "single", "count": 20, "scorePer": 2},
                {"type": "multiple", "count": 5, "scorePer": 2},
                {"type": "judge", "count": 10, "scorePer": 2},
                {"type": "blank", "count": 10, "scorePer": 3},
            ],
        },
        "chapters": [
            {"no": no, "name": name, "weight": weight}
            for no, name, weight in GROUP_CHAPTER.values()
        ],
        "questions": questions,
    }

    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump(bank, fh, ensure_ascii=False, indent=1)

    from collections import Counter

    print("题量：", len(questions), dict(Counter(q["type"] for q in questions)))
    print("状态：", dict(Counter(q["status"] for q in questions)))
    print("章节：", dict(Counter(q["chapter"] for q in questions)))
    print("解析缺失/过短(<60)：", [q["id"] for q in questions if len(q["explanation"]) < 60])
    print("待复核：", [(q["id"], q.get("reviewReasons")) for q in questions if q["status"] != "ok"])
    print("写入：", OUT)


if __name__ == "__main__":
    main()
