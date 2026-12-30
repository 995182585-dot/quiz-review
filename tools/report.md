# 题库解析报告

- 生成时间：2026-11-20
- 源文件：`题库.docx`（run 级 XML 解析，红色 = `EE0000`）
- 输出：`public/banks/network-interconnect-2026f.json`
- 图片：`public/banks/media/`，共 9 张

## 1. 分区题量（按原文分区）

| 分区 | 解析题数 | 单选 | 多选 | 填空 | 判断 | 简答 | 业务 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 一、单选题 | 162 | 162 | 0 | 0 | 0 | 0 | 0 |
| 二、多选题 | 61 | 5 | 55 | 0 | 1 | 0 | 0 |
| 三、填空题 | 53 | 0 | 0 | 53 | 0 | 0 | 0 |
| 四、判断题 | 70 | 0 | 0 | 0 | 70 | 0 | 0 |
| 五、简答题 | 31 | 0 | 0 | 0 | 0 | 31 | 0 |
| 六、业务题 | 6 | 0 | 0 | 0 | 0 | 0 | 6 |

## 2. answerSource 分布

| 题型 | explicit（文字） | color（红色） | derived（推导） | none | 合计 |
|---|---:|---:|---:|---:|---:|
| single | 23 | 144 | 0 | 0 | 167 |
| multiple | 55 | 0 | 0 | 0 | 55 |
| blank | 0 | 0 | 53 | 0 | 53 |
| judge | 30 | 0 | 41 | 0 | 71 |
| short | 21 | 0 | 0 | 10 | 31 |
| case | 3 | 0 | 0 | 3 | 6 |

> 单选题中 `answerSource=color` 的比例：**144 / 167（86.2%）**

## 3. need-review 清单

| # | id | paraIndex | 题型 | 题干（前40字） | 原因 |
|---:|---|---:|---|---|---|
| 1 | net-2026f-single-125 | 433 | single | DHCP 服务器分配 IP 地址的过程不包括: | 选项数为5(非4) |
| 2 | net-2026f-single-134 | 475 | single | 一台交换机有8 个端口,一个单播帧从某一端口进入了该交换机,但交换机在MAC地址 | 选项数为3(非4) |

## 4. answer-missing / duplicate 清单

### 4.1 answer-missing（无标准答案，不计正确率）

共 **13** 题。

| # | id | paraIndex | 题型 | 题干（前40字） |
|---:|---|---:|---|---|
| 1 | net-2026f-short-017 | 1247 | short | 简述静态路由、默认路由的特点及应用场合。 |
| 2 | net-2026f-short-018 | 1248 | short | 简述RIP的工作原理。 |
| 3 | net-2026f-short-019 | 1249 | short | 简述RIP的局限性、RIP路由环路及RIP防止路由环路机制。 |
| 4 | net-2026f-short-020 | 1250 | short | 简述RIPv1和RIPv2的区别 |
| 5 | net-2026f-short-021 | 1251 | short | 简述OSPF的工作原理。 |
| 6 | net-2026f-short-022 | 1252 | short | 简述OSPF的路由区域报文类型。 |
| 7 | net-2026f-short-023 | 1253 | short | 为什么要进行OSPF区域划分? |
| 8 | net-2026f-short-026 | 1263 | short | 简述PAT的工作原理及配置过程。 |
| 9 | net-2026f-short-027 | 1264 | short | 简述VLAN中的ACCESS端口、Trunk端口、hybrid端口收发数据帧的规 |
| 10 | net-2026f-short-028 | 1265 | short | OSPF的Router ID的作用是什么?它是怎样产生的? |
| 11 | net-2026f-case-003 | 1341 | case | 拓扑图及网段地址如图所示。要求:(1)采用OSPF协议完成路由协议配置。其中设备 |
| 12 | net-2026f-case-004 | 1345 | case | 拓扑图及网段地址如图所示。要求:通过浮动静态路由,使PC1与PC2之间的通信使用 |
| 13 | net-2026f-case-005 | 1348 | case | 拓扑图及网段地址如图所示。要求:(1)通过三层交换机实现VLAN间通信的配置 ( |

### 4.2 duplicate（保留但标记）

| # | id | duplicateOf | paraIndex | 题干（前40字） |
|---:|---|---|---:|---|
| 1 | net-2026f-multiple-003 | net-2026f-multiple-024 | 601 | 以下哪些是具体的网络协议? |
| 2 | net-2026f-multiple-022 | net-2026f-multiple-001 | 731 | 以下哪些是网络通信的例子? |
| 3 | net-2026f-multiple-023 | net-2026f-multiple-002 | 737 | 以下哪些与封装和解封装的目的有关? ( ) |
| 4 | net-2026f-judge-060 | net-2026f-judge-041 | 1141 | 在园区网络中通过使用链路聚合、堆叠技术可以提高网络可靠性。 |

## 5. 图片绑定清单

| # | 题目 id | 题型 | paraIndex | 图片 | 题干（前30字） |
|---:|---|---|---:|---|---|
| 1 | net-2026f-judge-042 | judge | 1085 | media/image1.png | 如下图所示,主机A和主机B不能通信。 |
| 2 | net-2026f-judge-057 | judge | 1131 | media/image2.png | 如图所示,如果主机A有主机B的ARP缓存,则主机A可以Pin |
| 3 | net-2026f-case-001 | case | 1277 | media/image3.png | vlan间通信,要求:vlan 2 vlan3不能通信,vl |
| 4 | net-2026f-case-002 | case | 1291 | media/image4.png | 请在下图中,采用OSPF协议完成相应配置,实现网络的互联互通 |
| 5 | net-2026f-case-003 | case | 1341 | media/image5.png | 拓扑图及网段地址如图所示。要求:(1)采用OSPF协议完成路 |
| 6 | net-2026f-case-004 | case | 1345 | media/image6.png | 拓扑图及网段地址如图所示。要求:通过浮动静态路由,使PC1与 |
| 7 | net-2026f-case-004 | case | 1345 | media/image7.png | 拓扑图及网段地址如图所示。要求:通过浮动静态路由,使PC1与 |
| 8 | net-2026f-case-005 | case | 1348 | media/image8.png | 拓扑图及网段地址如图所示。要求:(1)通过三层交换机实现VL |
| 9 | net-2026f-case-006 | case | 1353 | media/image9.png | 拓扑图及网段地址如图所示。要求:(1)通过交换机划分VLAN |

- media 文件数：**9**；images 绑定数：**9**；带图题目数：**8**。
- 业务题总数 **6**，带图 **6**。

## 6. 章节分布

| 章节 | 题数 |
|---|---:|
| 1 网络基础与设备认知 | 92 |
| 2 VLAN 与端口 | 60 |
| 3 STP / RSTP | 32 |
| 4 IP 与路由协议 | 131 |
| 5 ACL | 15 |
| 6 广域网 / NAT / IPv6 / DHCP / WLAN | 53 |

## 7. 异常与说明

- 单选题答案为空：**0** 道（验收阈值为 ≤5）。
- 多选题选项数分布：{4: 29, 7: 5, 5: 12, 3: 7, 6: 2}（多选答案最多到 H，不套用单选 4 选项限制）。
- 重复题只标记 `status=duplicate` + `duplicateOf`，未删除。
- `source.paraIndex` 为 `word/document.xml` 中 `w:p` 的 0 基序号，可逐题回溯。

## 8. 题目解析

> 2026-11-20 更新：主学科题库已替换为用户提供的新版《网络互联技术基础题库.json》（id 前缀 `nc-`，题目重排、题干修订，答案完整，`need-review` / `answer-missing` 均为 0，重复题 3 道）。上文第 1~7 节为旧版 docx 解析的历史记录。
> 新版解析已按新题库重新生成；4 道填空题（`nc-blank-005 / 048 / 049 / 050`）空位标记统一为 `____`，答案未改动。

- 全部 **383 / 383** 道题均已写入 `explanation` 字段，应用内在“参考答案”下方展示“解析”。
- 解析字数：单选平均 125 字、多选平均 208 字、判断平均 156 字、填空平均 200 字、简答平均 367 字、业务平均 504 字。
- 解析分片源文件保存在 `tools/explanations/`，合并脚本为 `tools/apply_explanations.py`，可重复执行。
- 重复题解析开头标注与原题的重复关系。

