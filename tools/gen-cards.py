# -*- coding: utf-8 -*-
"""从《数据库原理与应用》期末复习知识大纲生成背诵卡片。

用法：py tools/gen-cards.py [知识大纲.docx]
      DOC=知识大纲.docx py tools/gen-cards.py
      不传参数时默认读取仓库根目录下的 数据库原理与应用期末复习知识大纲.docx
输出：public/banks/notes/database-principles-2026f.json

卡片结构：{ id, chapter, section, front, back[], keywords[] }
- front：正面提示（尽量生成问句，无法生成时用挖空后的原句）
- back ：答案要点（原句，长句按分号拆行）
- keywords：可在挖空模式中遮挡的关键词
"""
import json
import os
import re
import sys
import zipfile
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NS = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
DOC = os.environ.get('DOC') or os.path.join(ROOT, '数据库原理与应用期末复习知识大纲.docx')
OUT = os.path.join(ROOT, 'public', 'banks', 'notes', 'database-principles-2026f.json')
BANK_ID = 'database-principles-2026f'

VOCAB = [
    'FOREIGN KEY ... REFERENCES', '用户定义完整性', '数据库管理系统', '数据库应用系统', '数据库管理员',
    '实体完整性', '参照完整性', '完全函数依赖', '部分函数依赖', '传递函数依赖', '平凡函数依赖',
    '非平凡函数依赖', '最小函数依赖集', '数据库系统', '数据库', '数据字典', '关系模式', '函数依赖',
    '候选码', '超键', '主键', '外键', '元组', '属性', '关系代数', '笛卡尔积', '自然连接', '等值连接',
    '外连接', '内连接', '自连接', '子查询', '连接查询', '聚合函数', '并相容', '投影', '选择', '外模式',
    '内模式', '模式', '映像', '逻辑独立性', '物理独立性', '概念模型', '逻辑模型', '物理模型', '数据模型',
    '完整性约束', '完整性', '数据结构', '数据操作', '视图', '索引', '聚集索引', '非聚集索引', '唯一索引',
    '触发器', '存储过程', '事务', '原子性', '一致性', '隔离性', '持久性', '保存点', '丢失更新', '脏读',
    '不可重复读', '幻读', '隔离级别', '读未提交', '读已提交', '可重复读', '可串行化', '共享锁', '排它锁',
    '死锁', '封锁', '权限控制', '日志', '备份', '恢复', '需求分析', '概念结构设计', '逻辑结构设计',
    '物理结构设计', '数据流图', '实体', '联系', '一对一', '一对多', '多对多', '规范化', '无损连接',
    '保持函数依赖', '属性闭包', '自反律', '增广律', '传递律', '并发控制', '数据定义', '数据操纵',
    '数据控制', '数据查询', 'SELECT', 'FROM', 'WHERE', 'GROUP BY', 'HAVING', 'ORDER BY', 'DISTINCT',
    'COUNT', 'SUM', 'AVG', 'UNION', 'INSERT INTO', 'UPDATE', 'DELETE', 'DROP TABLE', 'TRUNCATE',
    'ALTER TABLE', 'CREATE VIEW', 'CREATE TABLE', 'CREATE', 'CHECK', 'DEFAULT', 'UNIQUE', 'PRIMARY KEY',
    'REFERENCES', 'NOT NULL', 'CHAR', 'VARCHAR', 'INT', 'DECIMAL', 'DATE', 'DATETIME', 'ER 模型',
    '1NF', '2NF', '3NF', 'BCNF', 'ACID',
]

# 关键词后面紧跟这些字时多半是另一个词（如“选择”->“选择性”），不做遮挡
TAIL_GUARD = '(?!性|化|率|值|项|类|者|员|表|图|面|点|间|集|式|型|法|学|个)'

# 自动问句里不能作为“术语”出现的字样
BAD_HEAD_CHARS = set('的与和按在该这那其两者中为分类般指')

STOP_HEADS = {
    '特点', '结果', '代价', '意义', '目的', '要素', '优点', '缺点', '分类', '组成', '性质', '类型',
    '核心', '关键', '前提', '原因', '区别', '作用', '原理', '特征', '步骤', '方法', '方式', '内容',
}

# 少数自动问句不理想的卡片，用人工问句覆盖（键为原文前缀）
FRONT_OVERRIDES = {
    '并发执行可能产生四类异常': '并发执行可能产生哪四类异常？',
    '关系代数只需记牢三个符号': '关系代数中 σ、π、⋈ 分别表示什么？',
}


def node_text(node):
    parts = []
    for child in node.iter():
        tag = child.tag.split('}')[-1]
        if tag == 't' and child.text:
            parts.append(child.text)
        elif tag == 'tab':
            parts.append('\t')
        elif tag == 'br':
            parts.append('\n')
    return ''.join(parts).strip()


def style_of(p):
    ppr = p.find('w:pPr', NS)
    if ppr is None:
        return ''
    ps = ppr.find('w:pStyle', NS)
    return ps.get('{%s}val' % NS['w']) if ps is not None else ''


def read_blocks():
    if not os.path.exists(DOC):
        raise SystemExit('找不到 Word 文档：%s\n用法：py tools/gen-cards.py [知识大纲.docx]' % DOC)
    with zipfile.ZipFile(DOC) as zf:
        root = ET.fromstring(zf.read('word/document.xml'))
    body = root.find('w:body', NS)
    blocks = []
    for child in body:
        tag = child.tag.split('}')[-1]
        if tag == 'p':
            text = node_text(child)
            if text:
                blocks.append(('p', style_of(child), text))
        elif tag == 'tbl':
            rows = []
            for row in child.findall('w:tr', NS):
                cells = [node_text(cell) for cell in row.findall('w:tc', NS)]
                if cells:
                    rows.append(cells)
            blocks.append(('tbl', 'TABLE', rows))
    return blocks


def has_valid_occurrence(text, term):
    for match in re.finditer(re.escape(term), text):
        tail = text[match.end():match.end() + 1]
        if tail and tail in '性化率值项类者员表图面点间集式型法学个':
            continue
        return True
    return False


def pick_keywords(text, limit=3):
    picked = []

    def add(term):
        term = term.strip()
        if len(term) < 2 or term in picked or term not in text:
            return
        if not has_valid_occurrence(text, term):
            return
        picked.append(term)

    for quoted in re.findall(r'“([^”]{2,12})”', text):
        add(quoted)
    for word in sorted(VOCAB, key=len, reverse=True):
        if len(picked) >= limit:
            break
        add(word)
    if not picked:
        term = head_term(text)
        if term:
            picked.append(term)
    return picked[:limit]


def mask_text(text, keywords):
    if not keywords:
        return text
    pattern = '|'.join(re.escape(word) for word in sorted(keywords, key=len, reverse=True))
    masked = re.sub('(?:%s)%s' % (pattern, TAIL_GUARD), '____', text)
    return re.sub('(?:____)+', '____', masked)


HEAD_CUT = re.compile(
    r'是|为|指|包括|分为|可|能|不|应|必|需|要|用|按|把|将|由|在|对|从|以|和|与|及|、|保留|使用|'
    r'采用|实现|表示|描述|保证|允许|要求|建立|删除|修改|查询|存储|记录|提供|导致|产生|决定'
)


def head_term(text):
    match = HEAD_CUT.search(text)
    head = text[:match.start()] if match else text
    head = re.sub(r'(一般|通常|都|也|就|共|主要|一般可)$', '', head.strip())
    if 2 <= len(head) <= 12:
        return head
    return ''


def make_front(text, keywords):
    t = text.strip()

    for prefix, front in FRONT_OVERRIDES.items():
        if t.startswith(prefix):
            return front

    m = re.match(r'^(第[一二三四]步)[，,]\s*(.+)$', t, re.S)
    if m:
        return f'范式分析：{m.group(1)}做什么？'

    m = re.match(r'^(.{2,16}?)(?:按|分为)?([一二三四五六])步[:：]', t)
    if m:
        return f'{m.group(1)}有哪些步骤？'

    m = re.match(r'^(.{2,20}?)(?:一般|通常)?(?:可分为|分为|分两类|分三类)', t)
    if m:
        noun = '哪几个阶段' if '阶段' in t[:40] else '哪几类'
        return f'{m.group(1)}可分为{noun}？'

    # 多定义：A 是…，B 是…
    lefts = []
    for clause in re.split(r'[，；。]', t):
        cm = re.match(r'^([\u4e00-\u9fa5A-Za-z0-9 ]{2,12})是(.+)$', clause.strip())
        if not cm:
            continue
        head = cm.group(1).strip()
        if set(head) & BAD_HEAD_CHARS or head in STOP_HEADS:
            continue
        lefts.append(head)
    if len(lefts) >= 2:
        return f'{"、".join(lefts[:4])}分别是什么？'

    rules = [
        (r'^([\u4e00-\u9fa5A-Za-z0-9 ]{2,22}?)的(作用|功能|特点|目的|意义|优点|缺点|分类|组成|性质|类型|要素|三要素|成果|基本原理)(?:是|：|:)', '{}的{}是什么？'),
        (r'^([\u4e00-\u9fa5A-Za-z0-9 ]{2,16}?)(?:要记|要牢记|要记牢|记住|记牢|注意)[:：]', '{}有哪些要点？'),
        (r'^([\u4e00-\u9fa5A-Za-z0-9 ]{2,16}?)要检查[:：]', '{}要检查哪些内容？'),
        (r'^([\u4e00-\u9fa5A-Za-z0-9 ]{2,18}?)(?:要|需要|应)满足([^：:]{0,8})[:：]', '{}要满足哪些条件？'),
        (r'^([\u4e00-\u9fa5A-Za-z0-9 ]{2,16}?)(?:又称|又称作|也叫|也称)', '什么是{}？'),
        (r'^([\u4e00-\u9fa5A-Za-z0-9 ]{2,14}?)由(.+?)组成', '{}由哪些部分组成？'),
        (r'^([\u4e00-\u9fa5A-Za-z0-9 ]{2,14}?)负责', '{}负责哪些工作？'),
        (r'^(.{2,30}?)之间的映像(?:保证|确保)', '{}之间的映像有什么作用？'),
        (r'^([\u4e00-\u9fa5A-Za-z0-9 ]{2,12}?)表示', '{}表示什么？'),
        (r'^([\u4e00-\u9fa5A-Za-z0-9 ]{2,18}?)(?:包括|包含)(.+?)[，。；]', '{}包括哪些内容？'),
        (r'^(?:常见的|常用的)?([\u4e00-\u9fa5A-Za-z0-9 ]{2,16}?)(?:有|共有)([^。，]*?)、', '{}有哪些？'),
        (r'^([\u4e00-\u9fa5A-Za-z0-9 ]{2,18}?)(?:用于|用来)', '{}用于做什么？'),
        (r'^([^，。]{2,20}?)与([^，。]{2,20}?)的(?:区别|不同)', '{}与{}有什么区别？'),
        (r'^([\u4e00-\u9fa5A-Za-z0-9 ]{2,12})[:：]', '{}指的是什么？'),
        (r'^([\u4e00-\u9fa5A-Za-z0-9 ]{2,14}?)针对', '{}针对什么？有什么要求？'),
        (r'^([^，。]{2,20}?)与([^，。]{2,20}?)是同一', '{}与{}是什么关系？'),
        (r'^([\u4e00-\u9fa5A-Za-z0-9 ]{2,14}?)是(?!不|否|由|指|说)', '什么是{}？'),
    ]
    for pattern, template in rules:
        m = re.match(pattern, t)
        if not m:
            continue
        groups = [g.strip().rstrip('，。；：') for g in m.groups() if g]
        if not groups or any(len(g) < 2 for g in groups):
            continue
        if template.startswith('什么是') and set(groups[0]) & BAD_HEAD_CHARS:
            continue
        if template.startswith('{}包括') and ('指' in groups[0] or groups[0].endswith('中')):
            continue
        if template.count('{}') == 1:
            front = template.format(groups[0])
        else:
            front = template.format(groups[0], groups[1])
        if len(front) > 46:
            continue
        return front

    masked = mask_text(t, keywords)
    if masked == t:
        term = head_term(t)
        if term:
            masked = t.replace(term, '____')
    return masked


def split_back(text):
    parts = [p.strip() for p in re.split(r'[；;]', text) if p.strip()]
    if len(parts) >= 2 and all(len(p) >= 6 for p in parts):
        return parts
    return [text.strip()]


def main():
    global DOC
    if len(sys.argv) > 1:
        DOC = sys.argv[1]
    blocks = read_blocks()
    chapters = []
    cards = []
    chapter_no = 0
    section_name = ''
    section_index = 0
    card_index = 0

    for kind, style, payload in blocks:
        if style == 'Heading1':
            m = re.match(r'^[一二三四五六七八九十]+、\s*(.+)$', payload)
            chapter_no += 1
            chapters.append({'no': chapter_no, 'name': (m.group(1) if m else payload).strip()})
            section_name = ''
            section_index = 0
            continue
        if style == 'Heading2':
            m = re.match(r'^（[一二三四五六七八九十]+）\s*(.+)$', payload)
            section_name = (m.group(1) if m else payload).strip()
            section_index += 1
            continue
        if chapter_no == 0:
            continue

        if kind == 'tbl':
            for cells in payload[1:]:
                if len(cells) < 2:
                    continue
                topic, answer = cells[0].strip(), cells[1].strip()
                if not topic or not answer:
                    continue
                card_index += 1
                keywords = [item for item in re.split(r'\s*/\s*', topic) if item]
                cards.append({
                    'id': f'{BANK_ID}:c{chapter_no:02d}-{section_index or 1}-{card_index:03d}',
                    'chapter': chapter_no,
                    'section': section_name or '高频易混淆点对照',
                    'front': f'{"、".join(keywords)}有什么区别？',
                    'back': [p.strip() for p in re.split(r'[；;]', answer) if p.strip()],
                    'keywords': keywords[:4],
                })
            continue

        text = payload
        if len(text) < 12:
            continue
        if re.match(r'^(表\d|[一二三四五六七八九十]+、|（[一二三四五六七八九十]+）)', text):
            continue
        if text.endswith(('：', ':')) and len(text) < 30:
            continue
        if '课程：' in text:
            continue

        section = section_name or chapters[chapter_no - 1]['name']

        # SQL 模板：首行是标题，其余是代码
        if text.startswith('【模板'):
            lines = text.split('\n')
            title = re.sub(r'^【模板.】\s*', '', lines[0]).strip()
            code = '\n'.join(lines[1:]).strip()
            card_index += 1
            keywords = [word for word in
                        ['SELECT', 'FROM', 'WHERE', 'ORDER BY', 'GROUP BY', 'HAVING', 'JOIN', 'ON',
                         'CREATE VIEW', 'CREATE TABLE', 'PRIMARY KEY', 'FOREIGN KEY', 'REFERENCES',
                         'CHECK', 'NOT NULL', 'UNIQUE'] if word in code][:3]
            cards.append({
                'id': f'{BANK_ID}:c{chapter_no:02d}-{section_index or 1}-{card_index:03d}',
                'chapter': chapter_no,
                'section': section,
                'front': f'默写「{title}」的 SQL 模板。',
                'back': [code],
                'keywords': keywords,
            })
            continue

        keywords = pick_keywords(text)
        card_index += 1
        cards.append({
            'id': f'{BANK_ID}:c{chapter_no:02d}-{section_index or 1}-{card_index:03d}',
            'chapter': chapter_no,
            'section': section,
            'front': make_front(text, keywords),
            'back': split_back(text),
            'keywords': keywords,
        })

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as fh:
        json.dump({
            'bankId': BANK_ID,
            'source': '《数据库原理与应用》期末复习知识大纲',
            'updatedAt': '2026-12-30',
            'chapters': chapters,
            'cards': cards,
        }, fh, ensure_ascii=False, indent=2)

    print(f'chapters={len(chapters)} cards={len(cards)}')
    for card in cards:
        print(f'{card["id"]}\t{card["front"]}')


if __name__ == '__main__':
    main()
