#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
docx2json.py — 从 DOCX 题库提取 run 级格式（红色/加粗）与内嵌图片，生成题库 JSON。

严格禁止只取纯文本：本脚本读取 w:rPr/w:color 的 w:val，按字符记录红色掩码，
并解析 a:blip/@r:embed + document.xml.rels 绑定图片到题目。

用法:
  python tools/docx2json.py --docx "题库.docx" \
      --out public/banks/network-interconnect-2026f.json \
      --media public/banks/media \
      --report tools/report.md
"""
import argparse
import difflib
import json
import os
import re
import shutil
import zipfile
import xml.etree.ElementTree as ET
from collections import Counter, OrderedDict

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
A = "http://schemas.openxmlformats.org/drawingml/2006/main"
R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
V = "urn:schemas-microsoft-com:vml"
PKG_REL = "http://schemas.openxmlformats.org/package/2006/relationships"
NS = {"w": W, "a": A, "r": R, "v": V}


def q(tag):
    return "{%s}%s" % (W, tag)


def is_red_color(value):
    if not value:
        return False
    v = value.strip().upper().lstrip("#")
    if v in ("AUTO", "000000"):
        return False
    if v in ("EE0000", "FF0000", "C00000", "E36C0A", "FF3333", "CC0000", "E60000", "D90000"):
        return True
    if len(v) == 6:
        try:
            r, g, b = int(v[0:2], 16), int(v[2:4], 16), int(v[4:6], 16)
            return r >= 180 and g <= 90 and b <= 90
        except ValueError:
            return False
    return False


class Para(object):
    __slots__ = ("index", "style", "text", "red", "bold", "images")

    def __init__(self, index, style, text, red, bold, images):
        self.index = index
        self.style = style
        self.text = text
        self.red = red
        self.bold = bold
        self.images = images


def extract_paragraphs(docx_path):
    with zipfile.ZipFile(docx_path) as z:
        doc = ET.fromstring(z.read("word/document.xml"))
        rels_root = ET.fromstring(z.read("word/_rels/document.xml.rels"))
        rels = {}
        for rel in rels_root.findall("{%s}Relationship" % PKG_REL):
            rels[rel.get("Id")] = rel.get("Target")
        body = doc.find("w:body", NS)
        paras = []
        for idx, p in enumerate(body.iter(q("p"))):
            ppr = p.find("./w:pPr", NS)
            style = ""
            if ppr is not None:
                ps = ppr.find("./w:pStyle", NS)
                if ps is not None:
                    style = ps.get(q("val")) or ""
            text_chars = []
            reds = []
            bolds = []
            images = []
            for r in p.iter(q("r")):
                rpr = r.find("./w:rPr", NS)
                is_red = False
                is_bold = False
                if rpr is not None:
                    c = rpr.find("./w:color", NS)
                    if c is not None:
                        is_red = is_red_color(c.get(q("val")))
                    if rpr.find("./w:b", NS) is not None:
                        is_bold = True
                for child in list(r):
                    if child.tag == q("t"):
                        for ch in (child.text or ""):
                            text_chars.append(ch)
                            reds.append(is_red)
                            bolds.append(is_bold)
                    elif child.tag == q("tab"):
                        text_chars.append(" ")
                        reds.append(is_red)
                        bolds.append(is_bold)
                    elif child.tag in (q("br"), q("cr")):
                        text_chars.append("\n")
                        reds.append(is_red)
                        bolds.append(is_bold)
                for blip in r.iter("{%s}blip" % A):
                    rid = blip.get("{%s}embed" % R)
                    if rid and rid in rels:
                        images.append(rels[rid])
                for img in r.iter("{%s}imagedata" % V):
                    rid = img.get("{%s}id" % R)
                    if rid and rid in rels:
                        images.append(rels[rid])
            paras.append(Para(idx, style, "".join(text_chars), reds, bolds, images))
        return paras, rels


SECTION_RE = re.compile(r"^\s*([一二三四五六七八九十]+)\s*[、.．]\s*(单选题|多选题|填空题|判断题|简答题|业务题|综合题|问答题)\s*$")
SECTION_TYPE = {
    "单选题": "single", "多选题": "multiple", "填空题": "blank",
    "判断题": "judge", "简答题": "short", "业务题": "case",
    "综合题": "case", "问答题": "short",
}

ANSWER_LINE_RE = re.compile(r"^\s*(答案|参考答案|正确答案)\s*[：:]")
EXPLAIN_LINE_RE = re.compile(r"^\s*(解析|解答|分析)\s*[：:]")
JUDGE_EXPLAIN_RE = re.compile(r"[（(]\s*(正确答案|解析)\s*[：:]")


def clean_text(s):
    if not s:
        return ""
    s = s.replace("\u00a0", " ")
    s = s.replace("\u3000", " ")
    # 全角 ASCII -> 半角（保留中文标点）
    out = []
    for ch in s:
        code = ord(ch)
        if 0xFF01 <= code <= 0xFF5E:
            out.append(chr(code - 0xFEE0))
        else:
            out.append(ch)
    s = "".join(out)
    s = re.sub(r"[ \t]+", " ", s)
    return s.strip()


TYPO_FIXES = [
    (r"RIPRIPng", "RIPng"),
    (r"R{3,}IP", "RIP"),
    (r"接按机", "交换机"),
    (r"下\s+列", "下列"),
    (r"只的一个", "只有一个"),
    (r"交接机", "交换机"),
    (r"交按机", "交换机"),
    (r"(?<![A-Za-z])P\s*地址", "IP 地址"),
    (r"HDCP", "DHCP"),
    (r"RouteUD", "Router ID"),
    (r"堆疊", "堆叠"),
    (r"IP-2", "RIP-2"),
    (r"一\s*-\s*条", "一条"),
    (r"一\s+条", "一条"),
    (r"两\s+种", "两种"),
]


def normalize_text(s):
    s = clean_text(s)
    for pat, rep in TYPO_FIXES:
        s = re.sub(pat, rep, s)
    s = re.sub(r"\s+([，。；：、？！])", r"\1", s)
    s = re.sub(r"([，。；：、？！])\s+", r"\1", s)
    s = re.sub(r"\s{2,}", " ", s)
    # 中文之间的 OCR 多余空格
    s = re.sub(r"(?<=[\u4e00-\u9fa5])\s+(?=[\u4e00-\u9fa5])", "", s)
    return s.strip()


def strip_number_prefix(s):
    return re.sub(r"^\s*\(?\d{1,3}\)?\s*[、.．]\s*", "", s).strip()


def strip_multi_prefix(s):
    s = re.sub(r"^\s*[（(]\s*(多选|双选|单选)\s*[）)]\s*", "", s)
    s = re.sub(r"^\s*[（(]\s*选择[一二两三四]\s*项\s*[）)]\s*", "", s)
    return s.strip()


def extract_inline_answer(text):
    """提取题干末尾/内部的单字母答案括号，如 （B） (A)。返回 (answers, cleaned_text)。"""
    answers = []
    cleaned = text
    # 只认独立的单字母括号，排除（    ）
    for m in re.finditer(r"[（(]\s*([A-Ha-h])\s*[）)]", text):
        answers.append(m.group(1).upper())
        cleaned = cleaned.replace(m.group(0), " ")
    # 形如 （A B C）/（A.B.C） 的多字母提示
    m2 = re.search(r"[（(]\s*([A-Ha-h](?:\s*[.．、,，]\s*[A-Ha-h]|\s+[A-Ha-h]){1,7})\s*[）)]\s*$", text)
    if m2:
        answers = re.findall(r"[A-Ha-h]", m2.group(1).upper())
        cleaned = cleaned.replace(m2.group(0), " ")
    return answers, re.sub(r"\s{2,}", " ", cleaned).strip()


def extract_explicit_answer(text):
    """从 '答案：ABC' / '答案： D' / '答案： 正确' 中提取。"""
    m = re.search(r"(?:答案|参考答案|正确答案)\s*[：:]\s*([A-Ha-h](?:[\s、,，]*[A-Ha-h])*)", text)
    if m:
        letters = re.findall(r"[A-Ha-h]", m.group(1).upper())
        return letters
    m = re.search(r"(?:答案|参考答案|正确答案)\s*[：:]\s*(正确|错误|对|错|√|×|是|否)", text)
    if m:
        return [m.group(1)]
    return []


def is_answer_or_explain(text):
    return bool(ANSWER_LINE_RE.match(text) or EXPLAIN_LINE_RE.match(text))


def has_blank_placeholder(text):
    return bool(re.search(r"[（(]\s{2,}[）)]", text) or re.search(r"_{2,}", text))


def ends_question(text):
    t = re.sub(r"[（(]\s*[A-Ha-h]\s*[）)]\s*$", "", text).strip()
    return bool(re.search(r"[?？]\s*$", t))


def parse_markers(text, start_key="A", max_key="H"):
    """按顺序查找选项字母标记，支持 A．32B．64 这种无空格连排。"""
    markers = []
    pos = 0
    key_idx = ord(start_key) - ord("A")
    while key_idx < ord(max_key) - ord("A") + 1:
        letter = chr(ord("A") + key_idx)
        # 优先匹配 字母+分隔符；退化为 字母+空白（用于 'B 0级'）
        pat = re.compile(r"%s\s*[.．、)）]" % letter)
        m = pat.search(text, pos)
        if m is None:
            pat2 = re.compile(r"(?<=\s)%s(?=\s)" % letter)
            m = pat2.search(text, pos)
        if m is None:
            # 允许首个字母缺省（如 “A类地址 B．…” 中 A 不是标记）
            if not markers and key_idx == 0:
                key_idx += 1
                continue
            break
        markers.append((letter, m.start(), m.end()))
        pos = m.end()
        key_idx += 1
    return markers


def option_red_stats(p, start, end, marker_start=None, marker_end=None):
    chars = list(p.text[start:end])
    reds = p.red[start:end]
    non_space = sum(1 for c in chars if not c.isspace())
    red_count = sum(1 for c, r in zip(chars, reds) if r and not c.isspace())
    ratio = (red_count / non_space) if non_space else 0.0
    prefix_red = False
    if marker_start is not None and marker_end is not None:
        prefix_red = any(p.red[marker_start:marker_end])
    return ratio, prefix_red


def make_option(p, key, text, start, end, marker_start=None, marker_end=None):
    ratio, prefix_red = option_red_stats(p, start, end, marker_start, marker_end)
    clean = clean_text(text).lstrip(".．、)） ").strip()
    return OrderedDict([
        ("key", key),
        ("text", clean),
        ("_ratio", round(ratio, 3)),
        ("_prefix_red", prefix_red),
        ("_start", start),
        ("_end", end),
    ])


def parse_option_para(p, expected_key="A"):
    """把一段切为若干选项；无字母前缀则整段算一个选项。"""
    text = p.text
    markers = parse_markers(text, expected_key)
    if not markers:
        stripped = text.strip()
        if not stripped:
            return [], ""
        start = len(text) - len(text.lstrip())
        end = len(text.rstrip())
        return [make_option(p, expected_key, text[start:end], start, end)], ""
    prefix_text = text[:markers[0][1]].strip()
    options = []
    # 首选项没有字母前缀，但后续选项有（如 "A类地址 B．B类地址 ..."）
    first_letter = markers[0][0]
    if prefix_text and expected_key == "A" and first_letter == "B":
        p_start = len(text) - len(text.lstrip())
        options.append(make_option(p, "A", prefix_text, p_start, markers[0][1]))
    for i, (letter, ms, me) in enumerate(markers):
        seg_start = me
        seg_end = markers[i + 1][1] if i + 1 < len(markers) else len(text)
        seg = text[seg_start:seg_end]
        if not seg.strip():
            continue
        options.append(make_option(p, letter, seg, seg_start, seg_end, ms, me))
    return options, prefix_text


def strip_option_meta(opt):
    return OrderedDict([("key", opt["key"]), ("text", opt["text"])])


class Question(object):
    def __init__(self, qtype, section, para_index):
        self.type = qtype
        self.section = section
        self.para_index = para_index
        self.stem_parts = []
        self.options = []
        self.answer_lines = []
        self.explain_lines = []
        self.images = []
        self.raw_texts = []
        self.blank_answers = []
        self.judge_answer = None
        self.reference_answer = ""
        self.explanation = ""
        self.answer_source = "none"
        self.answers = []
        self.status = "ok"
        self.reasons = []
        self.conflict = False
        self.tags = []
        self.chapter = 1
        self.difficulty = 1

    @property
    def stem(self):
        return normalize_text(" ".join([s for s in self.stem_parts if s.strip()]))

    def add_reason(self, reason):
        self.reasons.append(reason)
        self.status = "need-review"


def group_sections(paras):
    """按分区标题切段，返回 [(section_name, section_type, [paras])]。"""
    sections = []
    current = None
    for p in paras:
        t = p.text.strip()
        m = SECTION_RE.match(t)
        if m:
            name = m.group(0).strip()
            stype = SECTION_TYPE.get(m.group(2), "single")
            current = (name, stype, [])
            sections.append(current)
            continue
        if current is not None:
            current[2].append(p)
    # 第一个分区之前的内容忽略
    return sections


def build_single_block(paras):
    questions = []
    cur = None

    def flush():
        nonlocal cur
        if cur is not None and cur.stem:
            questions.append(cur)
        cur = None

    for p in paras:
        text = p.text.strip()
        if not text and not p.images:
            continue
        if not text:
            if cur is not None:
                cur.images.extend(p.images)
            continue
        if is_answer_or_explain(text):
            if cur is not None:
                cur.answer_lines.append(text)
            continue

        # 命令行续行（选项文本换行），如 [Router-acl-basic-2000]rule ...
        if cur is not None and cur.options and re.match(r"^[\[［]", text):
            cur.options[-1]["text"] = (cur.options[-1]["text"] + " " + clean_text(text)).strip()
            continue

        is_option_start = bool(re.match(r"^[A-H]\s*[.．、)）]", text))
        n_markers = len(re.findall(r"(?<![A-Za-z0-9])[A-H]\s*[.．、)）]", text))

        is_stem = False
        if cur is None:
            is_stem = True
        elif is_option_start:
            is_stem = False
        elif n_markers >= 2 and not re.search(r"[?？]\s*$", text):
            is_stem = False
        elif ends_question(text):
            is_stem = True
        elif re.search(r"[（(]\s{2,}[）)]", text):
            is_stem = True
        elif re.search(r"[（(]\s*[）)]\s*$", text) and len(text) > 8:
            is_stem = True
        elif cur.options and text.endswith(("。", "：", ":")):
            is_stem = True
        elif cur.options and len(cur.options) >= 5:
            # 5 个选项已满，后续无前缀行视为上一选项的续行
            cur.options[-1]["text"] = (cur.options[-1]["text"] + " " + clean_text(text)).strip()
            continue
        elif not cur.options and len(text) > 20 and text.endswith("。"):
            # 题干续行（极少）
            cur.stem_parts.append(text)
            continue

        if is_stem:
            flush()
            cur = Question("single", "一、单选题", p.index)
            cur.raw_texts.append(text)
            # 题干内可能直接带选项
            inline_opts, prefix = parse_option_para(p, "A")
            if len(inline_opts) >= 2 and re.search(r"[?？]", prefix or ""):
                cur.stem_parts.append(prefix)
                cur.options.extend(inline_opts)
            else:
                cur.stem_parts.append(text)
                if p.images:
                    cur.images.extend(p.images)
        else:
            cur.raw_texts.append(text)
            expected = chr(ord("A") + len(cur.options)) if len(cur.options) < 8 else "H"
            opts, _ = parse_option_para(p, expected)
            cur.options.extend(opts)
            if p.images:
                cur.images.extend(p.images)
    flush()
    return questions


def build_multiple_block(paras):
    questions = []
    cur = None

    def flush():
        nonlocal cur
        if cur is not None and cur.stem:
            questions.append(cur)
        cur = None

    for p in paras:
        text = p.text.strip()
        if not text and not p.images:
            continue
        if not text:
            if cur is not None:
                cur.images.extend(p.images)
            continue
        if is_answer_or_explain(text):
            if cur is not None:
                cur.answer_lines.append(text)
            continue

        is_prefix = bool(re.match(r"^\s*[（(]\s*(多选|双选|单选)\s*[）)]", text))
        is_option_start = bool(re.match(r"^[A-H]\s*[.．、)）]", text))

        is_stem = False
        if cur is None:
            is_stem = True
        elif is_prefix:
            is_stem = True
        elif is_option_start:
            is_stem = False
        elif cur.answer_lines and not is_answer_or_explain(text):
            is_stem = True
        elif ends_question(text) and cur.options:
            is_stem = True
        elif re.search(r"[（(]\s*[）)]\s*$", text) and cur.options and len(text) > 15:
            is_stem = True

        if is_stem:
            flush()
            cur = Question("multiple", "二、多选题", p.index)
            cur.raw_texts.append(text)
            cur.stem_parts.append(strip_multi_prefix(strip_number_prefix(text)))
            if p.images:
                cur.images.extend(p.images)
        else:
            cur.raw_texts.append(text)
            expected = chr(ord("A") + len(cur.options)) if len(cur.options) < 8 else "H"
            opts, prefix = parse_option_para(p, expected)
            if prefix and not cur.options and len(cur.stem_parts) == 1:
                # 同一段里题干+选项
                cur.stem_parts[0] = cur.stem_parts[0] + " " + prefix
            cur.options.extend(opts)
            if p.images:
                cur.images.extend(p.images)
    flush()
    return questions


def build_blank_block(paras):
    questions = []
    for p in paras:
        text = p.text.strip()
        if not text:
            continue
        if is_answer_or_explain(text):
            continue
        cur = Question("blank", "三、填空题", p.index)
        cur.raw_texts.append(text)
        cur.stem_parts.append(text)
        if p.images:
            cur.images.extend(p.images)
        questions.append(cur)
    return questions


def build_judge_block(paras):
    questions = []
    cur = None

    def flush():
        nonlocal cur
        if cur is not None and cur.stem:
            questions.append(cur)
        cur = None

    for p in paras:
        text = p.text.strip()
        if not text and not p.images:
            continue
        if not text:
            if cur is not None:
                cur.images.extend(p.images)
            continue
        if re.match(r"^\s*[（(]\s*正确答案", text):
            if cur is not None:
                cur.explain_lines.append(text)
            continue
        if is_answer_or_explain(text):
            if cur is not None:
                cur.answer_lines.append(text)
            continue

        # 新的判断题：当前题已有答案，或没有任何待处理内容
        if cur is None or cur.answer_lines or re.search(r"[（(]\s*[√×]\s*[）)]", cur.stem_parts[-1] if cur.stem_parts else ""):
            flush()
            cur = Question("judge", "四、判断题", p.index)
            cur.raw_texts.append(text)
            cur.stem_parts.append(text)
        else:
            cur.raw_texts.append(text)
            cur.stem_parts.append(text)
        if p.images:
            cur.images.extend(p.images)
    flush()
    return questions


SHORT_START_RE = re.compile(
    r"^\s*(简述|说明|比较|解释|为什么|如何|请|试述|论述|阐述|什么|哪些|几|写出|列举)"
)


def is_short_question_start(text):
    t = text.strip()
    if not t:
        return False
    if is_answer_or_explain(t) or re.match(r"^\s*[（(]?\d+[）)]", t):
        return False
    if re.match(r"^\s*[①②③④⑤⑥⑦⑧⑨⑩]", t):
        return False
    if re.search(r"[?？]\s*$", t):
        return True
    if SHORT_START_RE.match(t):
        return True
    return False


def build_short_block(paras):
    questions = []
    cur = None
    for p in paras:
        text = p.text.strip()
        if not text:
            continue
        if is_short_question_start(text):
            if cur is not None:
                questions.append(cur)
            cur = Question("short", "五、简答题", p.index)
            cur.raw_texts.append(text)
            cur.stem_parts.append(text)
        else:
            if cur is None:
                cur = Question("short", "五、简答题", p.index)
                cur.stem_parts.append(text)
                cur.raw_texts.append(text)
            else:
                cur.answer_lines.append(text)
                cur.raw_texts.append(text)
        if p.images and cur is not None:
            cur.images.extend(p.images)
    if cur is not None:
        questions.append(cur)
    return questions


CASE_START_RE = re.compile(r"^\s*(\d{1,2})\s*[、.．]\s*")


def build_case_block(paras):
    questions = []
    cur = None
    expected_no = 1
    in_answer = False

    def flush():
        nonlocal cur
        if cur is not None:
            questions.append(cur)
        cur = None

    for p in paras:
        text = p.text.strip()
        if not text and not p.images:
            continue
        if not text:
            if cur is not None:
                cur.images.extend(p.images)
            continue
        m = CASE_START_RE.match(text)
        is_new = False
        if m and int(m.group(1)) == expected_no and re.search(
                r"拓扑|要求|下图|如图|通信|配置|实现|划分", text):
            is_new = True
        if is_new:
            flush()
            cur = Question("case", "六、业务题", p.index)
            cur.stem_parts.append(CASE_START_RE.sub("", text).strip())
            cur.raw_texts.append(text)
            expected_no += 1
            in_answer = False
            if p.images:
                cur.images.extend(p.images)
            continue
        if cur is None:
            cur = Question("case", "六、业务题", p.index)
            cur.stem_parts.append(text)
            cur.raw_texts.append(text)
            if p.images:
                cur.images.extend(p.images)
            continue

        cur.raw_texts.append(text)
        if is_answer_or_explain(text):
            cur.answer_lines.append(text)
            in_answer = True
        elif in_answer:
            cur.answer_lines.append(text)
        else:
            cur.stem_parts.append(text)
        if p.images:
            cur.images.extend(p.images)
    flush()
    return questions


def split_alternatives(chunk):
    parts = re.split(r"\s*(?:或者|或)\s*|\s*[/|]\s*", chunk)
    out = []
    for p in parts:
        p = clean_text(p).strip(" ;；")
        if not p:
            continue
        out.append(p)
        m = re.match(r"^([^（(]+)[（(][^）)]*[）)]$", p)
        if m and m.group(1).strip() not in out:
            out.append(m.group(1).strip())
    seen = []
    for x in out:
        if x not in seen:
            seen.append(x)
    return seen


def _dedupe_seq(items):
    out = []
    for x in items:
        if x and x not in out:
            out.append(x)
    return out


def split_answer_chunks(content):
    """按顶层 、，,;； 分隔，忽略嵌套括号。"""
    chunks = []
    depth = 0
    buf = []
    for ch in content:
        if ch in "（(":
            depth += 1
            buf.append(ch)
        elif ch in "）)":
            depth = max(0, depth - 1)
            buf.append(ch)
        elif ch in "、，,;；" and depth == 0:
            chunks.append("".join(buf).strip())
            buf = []
        else:
            buf.append(ch)
    if buf:
        chunks.append("".join(buf).strip())
    return [c for c in chunks if c]


def find_trailing_answer_paren(text):
    """找结尾的答案括号（允许嵌套一层，允许后面有句号）。"""
    s = text.rstrip()
    m = re.search(r"[。.]\s*$", s)
    if m:
        core = s[: m.start()]
    else:
        core = s
    if not core.endswith(("）", ")")):
        return None
    depth = 0
    start = None
    for i in range(len(core) - 1, -1, -1):
        ch = core[i]
        if ch in "）)":
            depth += 1
        elif ch in "（(":
            depth -= 1
            if depth == 0:
                start = i
                break
    if start is None:
        return None
    content = core[start + 1:-1]
    # 如果括号内还是普通题干说明，不作为答案
    if not content.strip():
        return None
    return start, content


def parse_blank_question(q):
    raw = q.stem_parts[0]
    text = clean_text(raw)
    trailing = find_trailing_answer_paren(text)
    answer_content = ""
    stem = text
    if trailing:
        start, content = trailing
        answer_content = content
        stem = text[:start].rstrip(" 。.")

    # 下划线内的内联答案 ___2000___
    inline_answers = []

    def repl_under(m):
        inner = m.group(1)
        if inner:
            inline_answers.append(inner)
        return "____"

    # 仅把“下划线中间夹字母数字”的形式当作内联答案，避免误吞相邻空位
    stem2 = re.sub(r"_{2,}([A-Za-z0-9][A-Za-z0-9./-]{0,19})_{2,}", repl_under, stem)
    # 纯下划线 / 空括号占位（空白数量不限）
    blank_count = len(re.findall(r"_{2,}", stem2)) + len(re.findall(r"[（(]\s*[）)]", stem2))
    stem2 = re.sub(r"[（(]\s*[）)]", "____", stem2)
    stem2 = re.sub(r"_{3,}", "____", stem2)
    stem2 = re.sub(r"\s+", " ", stem2).strip()

    chunks = split_answer_chunks(answer_content) if answer_content else []
    answers = []
    if inline_answers:
        answers = [[x] for x in inline_answers]
    elif chunks:
        if blank_count <= 1:
            alts = []
            for c in chunks:
                alts.extend(split_alternatives(c))
            answers = [_dedupe_seq(alts)]
        else:
            answers = [split_alternatives(c) for c in chunks]

    q.stem_parts = [stem2]
    q.blank_answers = answers
    if inline_answers:
        q.answer_source = "derived"
    elif answer_content:
        q.answer_source = "derived"
    else:
        q.answer_source = "none"

    if not answers:
        q.status = "answer-missing"
        q.add_reason("填空题未解析到答案")
    elif blank_count != len(answers):
        q.add_reason("空数(%d)与答案组数(%d)不一致" % (blank_count, len(answers)))
    if blank_count == 0:
        q.add_reason("未识别到空位占位符")
    q.answers = []


def finalize_judge(q):
    raw = " ".join(q.stem_parts)
    text = clean_text(raw)
    answer = None
    source = "none"

    # 行内 （√）/（×）
    m = re.search(r"[（(]\s*([√×✓✗])\s*[）)]", text)
    if m:
        answer = m.group(1)
        source = "derived"

    # 显式答案行
    explicit = None
    for line in q.answer_lines:
        m2 = re.search(r"(?:答案|参考答案|正确答案)\s*[：:]\s*(正确|错误|对|错|√|×|是|否)", line)
        if m2:
            explicit = m2.group(1)
            break
    if explicit is not None:
        answer = explicit
        source = "explicit"

    # 去掉题干里的答案标记与括号内解析
    stem = text
    stem = re.sub(r"[（(]\s*[√×✓✗]\s*[）)]", "", stem)
    inline_explain = ""
    m3 = re.search(r"[（(]\s*(正确答案|解析)\s*[：:]", stem)
    if m3:
        start = m3.start()
        depth = 0
        end = len(stem)
        for i in range(start, len(stem)):
            if stem[i] in "（(":
                depth += 1
            elif stem[i] in "）)":
                depth -= 1
                if depth == 0:
                    end = i + 1
                    break
        inline_explain = stem[start:end]
        stem = stem[:start] + stem[end:]
    stem = re.sub(r"\s{2,}", " ", stem).strip()
    q.stem_parts = [stem]

    explanation = []
    if inline_explain:
        explanation.append(re.sub(r"^[（(]\s*正确答案\s*[：:]\s*|\s*[）)]$", "", inline_explain))
    for line in q.explain_lines:
        x = re.sub(r"^\s*[（(]\s*(正确答案|解析)\s*[：:]\s*", "", line)
        x = re.sub(r"\s*[）)]\s*$", "", x)
        if x.strip():
            explanation.append(normalize_text(x))
    q.explanation = "\n".join(explanation)

    if answer is None:
        q.judge_answer = None
        q.answer_source = "none"
        q.status = "answer-missing"
        q.add_reason("判断题未解析到答案")
    else:
        norm = "正确" if answer in ("正确", "对", "是", "√", "✓") else "错误"
        q.judge_answer = norm
        q.answer_source = source
        q.answers = [norm]


def apply_color_answer(q):
    red = []
    for opt in q.options:
        if opt.get("_prefix_red") or opt.get("_ratio", 0) >= 0.5:
            red.append(opt["key"])
    return sorted(set(red))


def finalize_single(q):
    # 题干内联答案
    inline_answers, cleaned = extract_inline_answer(q.stem)
    q.stem_parts = [strip_multi_prefix(strip_number_prefix(cleaned))]
    explicit = list(inline_answers)
    for line in q.answer_lines:
        a = extract_explicit_answer(line)
        if a:
            explicit = a
            break
    color = apply_color_answer(q)

    if explicit:
        q.answers = sorted(set(explicit))
        q.answer_source = "explicit"
        if color and set(color) != set(explicit):
            q.conflict = True
            q.add_reason("显式答案与红色标注冲突(红:%s/文字:%s)" % ("".join(color), "".join(explicit)))
    elif color:
        q.answers = color
        q.answer_source = "color"
    else:
        q.answers = []
        q.answer_source = "none"
        q.status = "answer-missing"
        q.add_reason("未解析到答案")

    if len(q.answers) >= 2:
        q.type = "multiple"
        q.add_reason("单选题中出现多个答案")

    # 清理选项红色辅助字段
    q.options = [strip_option_meta(o) for o in q.options]
    if len(q.options) != 4:
        q.add_reason("选项数为%d(非4)" % len(q.options))
    keys = [o["key"] for o in q.options]
    if len(set(keys)) != len(keys):
        q.add_reason("选项字母重复")
    if q.answers and any(a not in keys for a in q.answers):
        q.add_reason("答案字母不在选项内")


def finalize_multiple(q):
    q.stem_parts = [strip_multi_prefix(strip_number_prefix(q.stem))]
    explicit = []
    inline_answers, cleaned = extract_inline_answer(q.stem)
    if inline_answers:
        explicit = inline_answers
        q.stem_parts = [cleaned]
    for line in q.answer_lines:
        a = extract_explicit_answer(line)
        if a:
            explicit = a
            break

    # 判断题混入多选区
    judge_like = any("正确" == x or "错误" == x for x in explicit if x in ("正确", "错误"))
    if judge_like and len(explicit) == 1:
        q.type = "judge"
        val = explicit[0]
        q.judge_answer = "正确" if val == "正确" else "错误"
        q.answers = [q.judge_answer]
        q.answer_source = "explicit"
        q.tags.append("原多选区")
        q.options = []
        expl = []
        for line in q.explain_lines:
            expl.append(re.sub(r"^\s*(解析|解答)\s*[：:]\s*", "", line))
        q.explanation = "\n".join([normalize_text(x) for x in expl if x.strip()])
        return

    color = apply_color_answer(q)
    q.options = [strip_option_meta(o) for o in q.options]
    if explicit:
        q.answers = sorted(set(explicit))
        q.answer_source = "explicit"
        if color and set(color) != set(q.answers):
            q.conflict = True
            q.add_reason("显式答案与红色标注冲突(红:%s/文字:%s)" % ("".join(color), "".join(q.answers)))
    elif color:
        q.answers = color
        q.answer_source = "color"
    else:
        q.answers = []
        q.answer_source = "none"
        q.status = "answer-missing"
        q.add_reason("未解析到答案")

    if len(q.answers) == 1:
        q.type = "single"
        if "原多选区" not in q.tags:
            q.tags.append("原多选区")
    keys = [o["key"] for o in q.options]
    if q.answers and any(a not in keys for a in q.answers):
        q.add_reason("答案字母不在选项内")
    if len(q.options) < 2:
        q.add_reason("选项数不足")
    if len(set(keys)) != len(keys):
        q.add_reason("选项字母重复")


def finalize_short(q):
    q.stem_parts = [normalize_text(q.stem)]
    ref = []
    for line in q.answer_lines:
        x = re.sub(r"^\s*(答案|参考答案|正确答案|答)\s*[：:]\s*", "", line)
        x = normalize_text(x)
        if x:
            ref.append(x)
    q.reference_answer = "\n".join(ref)
    q.answer_source = "explicit" if ref else "none"
    q.explanation = ""
    q.answers = []
    if not ref:
        q.status = "answer-missing"
    q.difficulty = 3


def finalize_case(q):
    q.stem_parts = [normalize_text(q.stem)]
    ref = []
    for line in q.answer_lines:
        x = re.sub(r"^\s*(答案|参考答案|正确答案)\s*[：:]\s*", "", line)
        x = normalize_text(x)
        if x:
            ref.append(x)
    q.reference_answer = "\n".join(ref)
    q.answer_source = "explicit" if ref else "none"
    q.answers = []
    if not ref:
        q.status = "answer-missing"
    q.difficulty = 3


def load_chapter_rules(path):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def assign_chapter(q, rules):
    text = " ".join([q.stem] + [o["text"] for o in q.options] + [q.reference_answer, q.explanation])
    scores = Counter()
    matched = {}
    for rule in rules["rules"]:
        ch = rule["chapter"]
        for kw in rule["keywords"]:
            n = text.count(kw)
            if n:
                scores[ch] += n * (1 + min(len(kw), 8) / 10.0)
                matched.setdefault(ch, []).append(kw)
    if not scores:
        q.chapter = 1
        return
    priority = {ch: i for i, ch in enumerate(rules.get("priority", []))}
    best = sorted(scores.items(), key=lambda kv: (-kv[1], priority.get(kv[0], 99)))[0][0]
    q.chapter = best
    for kw in matched.get(best, [])[:3]:
        if kw not in q.tags:
            q.tags.append(kw)


def question_key_for_dedupe(q):
    base = q.stem
    base = re.sub(r"[（(]\s*[）)]", "", base)
    base = re.sub(r"[\s，。；：、？！,.?;:（）()\[\]【】\-—_/\\\"'“”‘’]", "", base)
    return base.lower()


def option_key(text):
    return re.sub(r"[\s，。；：、？！,.?;:（）()\[\]【】\-—_/\\\"'“”‘’]", "", text).lower()


def info_score(q):
    return len(q.stem) + sum(len(o["text"]) for o in q.options) + len(q.reference_answer) + len(q.explanation)


def dedupe(questions):
    """题干相似 + 选项/答案一致才算重复，避免把“下列描述正确的是”误判。"""
    for i, a in enumerate(questions):
        if a.status == "duplicate":
            continue
        ka = question_key_for_dedupe(a)
        if len(ka) < 6:
            continue
        oa = "|".join(sorted(option_key(o["text"]) for o in a.options))
        for j in range(i + 1, len(questions)):
            b = questions[j]
            if b.status == "duplicate" or a.status == "duplicate":
                continue
            if a.type != b.type:
                continue
            kb = question_key_for_dedupe(b)
            if not kb:
                continue
            if difflib.SequenceMatcher(None, ka, kb).ratio() < 0.9:
                continue
            if sorted(a.answers) != sorted(b.answers):
                continue
            if a.type in ("single", "multiple", "judge"):
                ob = "|".join(sorted(option_key(o["text"]) for o in b.options))
                if a.type != "judge" and difflib.SequenceMatcher(None, oa, ob).ratio() < 0.85:
                    continue
            elif a.type == "blank":
                if a.blank_answers != b.blank_answers:
                    continue
            else:
                if difflib.SequenceMatcher(None, a.reference_answer, b.reference_answer).ratio() < 0.85:
                    continue
            # 保留信息更全的一条
            weak, strong = (a, b) if info_score(a) < info_score(b) else (b, a)
            weak.status = "duplicate"
            weak.duplicate_of = strong
            if weak is a:
                break


def build_questions(paras, rules):
    sections = group_sections(paras)
    builders = {
        "single": build_single_block,
        "multiple": build_multiple_block,
        "blank": build_blank_block,
        "judge": build_judge_block,
        "short": build_short_block,
        "case": build_case_block,
    }
    all_q = []
    for name, stype, plist in sections:
        qs = builders[stype](plist)
        for q in qs:
            q.section = name
        all_q.extend(qs)

    counters = Counter()
    for q in all_q:
        if q.type == "single":
            finalize_single(q)
        elif q.type == "multiple":
            finalize_multiple(q)
        elif q.type == "blank":
            parse_blank_question(q)
        elif q.type == "judge":
            finalize_judge(q)
        elif q.type == "short":
            finalize_short(q)
        elif q.type == "case":
            finalize_case(q)

        assign_chapter(q, rules)

        if q.type in ("single", "multiple"):
            q.difficulty = 1 if q.type == "single" else 2
        elif q.type in ("blank", "judge"):
            q.difficulty = 2

        counters[q.type] += 1
        q.seq = counters[q.type]

    # 去重（不删除）
    dedupe(all_q)

    # 生成 id
    for q in all_q:
        prefix = {
            "single": "single", "multiple": "multiple", "blank": "blank",
            "judge": "judge", "short": "short", "case": "case",
        }.get(q.type, "q")
        # 使用所属分区编号，避免转换题型后 id 冲突
        sec_prefix = {
            "一、单选题": "single", "二、多选题": "multiple", "三、填空题": "blank",
            "四、判断题": "judge", "五、简答题": "short", "六、业务题": "case",
        }.get(q.section, prefix)
        q.qid = "net-2026f-%s-%03d" % (sec_prefix, q.seq if q.seq else 0)

    # 重新编号以确保唯一（按原顺序）
    used = Counter()
    for q in all_q:
        sec_prefix = {
            "一、单选题": "single", "二、多选题": "multiple", "三、填空题": "blank",
            "四、判断题": "judge", "五、简答题": "short", "六、业务题": "case",
        }.get(q.section, "q")
        used[sec_prefix] += 1
        q.qid = "net-2026f-%s-%03d" % (sec_prefix, used[sec_prefix])

    # 去重引用回填
    for q in all_q:
        if q.status == "duplicate" and hasattr(q, "duplicate_of"):
            q.duplicate_of_id = q.duplicate_of.qid

    # 图片路径 -> media/xxx
    for q in all_q:
        imgs = []
        for t in q.images:
            name = os.path.basename(t)
            p = "media/" + name
            if p not in imgs:
                imgs.append(p)
        q.images = imgs

    return all_q, sections


def to_json_question(q):
    d = OrderedDict()
    d["id"] = q.qid
    d["type"] = q.type
    d["chapter"] = q.chapter
    d["tags"] = q.tags
    d["stem"] = q.stem
    d["options"] = q.options if q.options else []
    d["answers"] = q.answers
    d["answerSource"] = q.answer_source
    d["blankAnswers"] = q.blank_answers
    d["judgeAnswer"] = q.judge_answer
    d["referenceAnswer"] = q.reference_answer
    d["explanation"] = q.explanation
    d["images"] = q.images
    d["difficulty"] = q.difficulty
    d["status"] = q.status
    d["source"] = OrderedDict([
        ("doc", "题库.docx"),
        ("section", q.section),
        ("paraIndex", q.para_index),
    ])
    if q.conflict:
        d["conflict"] = True
    if q.status == "duplicate" and getattr(q, "duplicate_of_id", None):
        d["duplicateOf"] = q.duplicate_of_id
    if q.reasons:
        d["reviewReasons"] = q.reasons
    return d


BLUEPRINT = OrderedDict([
    ("totalScore", 100),
    ("durationMinutes", 90),
    ("sections", [
        OrderedDict([("type", "single"), ("count", 15), ("scorePer", 2)]),
        OrderedDict([("type", "blank"), ("count", 10), ("scorePer", 1)]),
        OrderedDict([("type", "judge"), ("count", 10), ("scorePer", 1)]),
        OrderedDict([("type", "short"), ("count", 6), ("scorePer", 6)]),
        OrderedDict([("type", "case"), ("count", 2), ("scorePer", 7)]),
    ]),
])

CHAPTERS = [
    OrderedDict([("no", 1), ("name", "网络基础与设备认知"), ("weight", 20)]),
    OrderedDict([("no", 2), ("name", "VLAN 与端口"), ("weight", 20)]),
    OrderedDict([("no", 3), ("name", "STP / RSTP"), ("weight", 10)]),
    OrderedDict([("no", 4), ("name", "IP 与路由协议"), ("weight", 35)]),
    OrderedDict([("no", 5), ("name", "ACL"), ("weight", 7)]),
    OrderedDict([("no", 6), ("name", "广域网 / NAT / IPv6 / DHCP / WLAN"), ("weight", 8)]),
]


def write_bank(questions, out_path):
    bank = OrderedDict()
    bank["bankId"] = "network-interconnect-2026f"
    bank["subject"] = "网络互联技术基础"
    bank["term"] = "2026-2027-1"
    bank["version"] = "1.0.0"
    bank["updatedAt"] = "2026-11-20"
    bank["examBlueprint"] = BLUEPRINT
    bank["chapters"] = CHAPTERS
    bank["questions"] = [to_json_question(q) for q in questions]
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(bank, f, ensure_ascii=False, indent=2)
    return bank


def copy_media(docx_path, media_dir):
    os.makedirs(media_dir, exist_ok=True)
    names = []
    with zipfile.ZipFile(docx_path) as z:
        for n in z.namelist():
            if n.startswith("word/media/"):
                base = os.path.basename(n)
                with z.open(n) as src, open(os.path.join(media_dir, base), "wb") as dst:
                    shutil.copyfileobj(src, dst)
                names.append(base)
    return sorted(names)


def md_escape(s):
    return s.replace("|", "\\|").replace("\n", " ")


def write_report(bank, questions, sections, media_names, report_path):
    lines = []
    add = lines.append
    add("# 题库解析报告")
    add("")
    add("- 生成时间：2026-11-20")
    add("- 源文件：`题库.docx`（run 级 XML 解析，红色 = `EE0000`）")
    add("- 输出：`public/banks/network-interconnect-2026f.json`")
    add("- 图片：`public/banks/media/`，共 %d 张" % len(media_names))
    add("")

    add("## 1. 分区题量（按原文分区）")
    add("")
    add("| 分区 | 解析题数 | 单选 | 多选 | 填空 | 判断 | 简答 | 业务 |")
    add("|---|---:|---:|---:|---:|---:|---:|---:|")
    raw_counts = Counter(q.section for q in questions)
    for name, _, _ in sections:
        qs = [q for q in questions if q.section == name]
        c = Counter(q.type for q in qs)
        add("| %s | %d | %d | %d | %d | %d | %d | %d |" % (
            name, len(qs), c["single"], c["multiple"], c["blank"], c["judge"], c["short"], c["case"]))
    add("")

    add("## 2. answerSource 分布")
    add("")
    add("| 题型 | explicit（文字） | color（红色） | derived（推导） | none | 合计 |")
    add("|---|---:|---:|---:|---:|---:|")
    for t in ("single", "multiple", "blank", "judge", "short", "case"):
        qs = [q for q in questions if q.type == t]
        c = Counter(q.answer_source for q in qs)
        add("| %s | %d | %d | %d | %d | %d |" % (t, c["explicit"], c["color"], c["derived"], c["none"], len(qs)))
    add("")

    singles = [q for q in questions if q.type == "single"]
    color_single = [q for q in singles if q.answer_source == "color"]
    add("> 单选题中 `answerSource=color` 的比例：**%d / %d（%.1f%%）**" % (
        len(color_single), len(singles), (100.0 * len(color_single) / len(singles)) if singles else 0))
    add("")

    add("## 3. need-review 清单")
    add("")
    add("| # | id | paraIndex | 题型 | 题干（前40字） | 原因 |")
    add("|---:|---|---:|---|---|---|")
    n = 0
    for q in questions:
        if q.status == "need-review":
            n += 1
            add("| %d | %s | %d | %s | %s | %s |" % (
                n, q.qid, q.para_index, q.type, md_escape(q.stem[:40]), md_escape("；".join(q.reasons))))
    if n == 0:
        add("| - | - | - | - | 无 | - |")
    add("")

    add("## 4. answer-missing / duplicate 清单")
    add("")
    add("### 4.1 answer-missing（无标准答案，不计正确率）")
    add("")
    missing = [q for q in questions if q.status == "answer-missing"]
    add("共 **%d** 题。" % len(missing))
    add("")
    add("| # | id | paraIndex | 题型 | 题干（前40字） |")
    add("|---:|---|---:|---|---|")
    for i, q in enumerate(missing, 1):
        add("| %d | %s | %d | %s | %s |" % (i, q.qid, q.para_index, q.type, md_escape(q.stem[:40])))
    if not missing:
        add("| - | - | - | - | 无 |")
    add("")
    add("### 4.2 duplicate（保留但标记）")
    add("")
    add("| # | id | duplicateOf | paraIndex | 题干（前40字） |")
    add("|---:|---|---|---:|---|")
    dups = [q for q in questions if q.status == "duplicate"]
    for i, q in enumerate(dups, 1):
        add("| %d | %s | %s | %d | %s |" % (
            i, q.qid, getattr(q, "duplicate_of_id", ""), q.para_index, md_escape(q.stem[:40])))
    if not dups:
        add("| - | - | - | - | 无 |")
    add("")

    add("## 5. 图片绑定清单")
    add("")
    add("| # | 题目 id | 题型 | paraIndex | 图片 | 题干（前30字） |")
    add("|---:|---|---|---:|---|---|")
    img_questions = [q for q in questions if q.images]
    k = 0
    for q in img_questions:
        for img in q.images:
            k += 1
            add("| %d | %s | %s | %d | %s | %s |" % (
                k, q.qid, q.type, q.para_index, img, md_escape(q.stem[:30])))
    add("")
    bound = sum(len(q.images) for q in questions)
    add("- media 文件数：**%d**；images 绑定数：**%d**；带图题目数：**%d**。" % (
        len(media_names), bound, len(img_questions)))
    case_imgs = [q for q in questions if q.type == "case" and q.images]
    add("- 业务题总数 **%d**，带图 **%d**。" % (
        len([q for q in questions if q.type == "case"]), len(case_imgs)))
    add("")

    add("## 6. 章节分布")
    add("")
    add("| 章节 | 题数 |")
    add("|---|---:|")
    cc = Counter(q.chapter for q in questions)
    for ch in CHAPTERS:
        add("| %d %s | %d |" % (ch["no"], ch["name"], cc[ch["no"]]))
    add("")

    add("## 7. 异常与说明")
    add("")
    single_missing = [q for q in singles if not q.answers]
    add("- 单选题答案为空：**%d** 道（验收阈值为 ≤5）。" % len(single_missing))
    for q in single_missing:
        add("  - `%s` para %d：%s" % (q.qid, q.para_index, q.stem[:60]))
    multi_opt = [q for q in questions if q.type == "multiple"]
    add("- 多选题选项数分布：%s（多选答案最多到 H，不套用单选 4 选项限制）。" % dict(Counter(len(q.options) for q in multi_opt)))
    add("- 重复题只标记 `status=duplicate` + `duplicateOf`，未删除。")
    add("- `source.paraIndex` 为 `word/document.xml` 中 `w:p` 的 0 基序号，可逐题回溯。")
    add("")

    os.makedirs(os.path.dirname(report_path), exist_ok=True)
    with open(report_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--docx", required=True)
    ap.add_argument("--out", default="public/banks/network-interconnect-2026f.json")
    ap.add_argument("--media", default="public/banks/media")
    ap.add_argument("--report", default="tools/report.md")
    ap.add_argument("--rules", default="tools/chapter-rules.json")
    args = ap.parse_args()

    paras, _ = extract_paragraphs(args.docx)
    rules = load_chapter_rules(args.rules)
    questions, sections = build_questions(paras, rules)
    media_names = copy_media(args.docx, args.media)
    bank = write_bank(questions, args.out)
    write_report(bank, questions, sections, media_names, args.report)

    print("paragraphs:", len(paras))
    print("sections:", [(s[0], len(s[2])) for s in sections])
    print("questions:", len(questions))
    print("types:", dict(Counter(q.type for q in questions)))
    print("sources:", dict(Counter(q.answer_source for q in questions)))
    print("status:", dict(Counter(q.status for q in questions)))
    print("media:", len(media_names))
    print("images bound:", sum(len(q.images) for q in questions))
    print("single empty answers:", len([q for q in questions if q.type == "single" and not q.answers]))


if __name__ == "__main__":
    main()
