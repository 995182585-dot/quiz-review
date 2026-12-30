# 网络互联技术基础 · 离线复习平台

面向 Android 手机 / 平板的完全离线复习应用。题库来自两份课程 Word 文档，按 run 级颜色与加粗信息提取答案，不依赖纯文本解析。

## 技术栈

- Vite 5 + React 18 + TypeScript（strict）
- Tailwind CSS 3（`darkMode: 'class'`）
- React Router 6、Zustand、Dexie（IndexedDB）
- vite-plugin-pwa（离线缓存）、Vitest
- Capacitor 7（Android 打包）

无后端、无账号、无云同步、无广告。

## 在线版（GitHub Pages）

推送到 `main` 后由 [.github/workflows/deploy.yml](.github/workflows/deploy.yml) 自动构建并发布到 GitHub Pages：`https://<用户名>.github.io/<仓库名>/`。

站点部署在仓库子路径下，构建时通过 `VITE_BASE` 传入子路径；路由使用 Hash 风格（地址形如 `/#/subject/xxx`），因此刷新与直接分享链接都不会 404。本地开发与 APK 仍使用根路径 `/`。

## Android APK

已接入 Capacitor 7；原生工程 `android/` 未纳入版本管理，首次构建前先用 `npx cap add android` 生成，之后可用 `npx cap sync android` 同步网页产物。

- 安装包：[release/NetworkReview-1.6-debug.apk](release/NetworkReview-1.6-debug.apk)
- 包名：`com.netinterconnect.review`，应用名「离线题库」
- 版本：1.6（versionCode 7），内置三门学科：网络互联技术基础（383 题）、数据库原理（79 题）、编译原理（80 题）
- 最低系统：Android 6.0（API 23），目标 API 35
- 签名：debug 签名，可直接侧载安装；上架应用商店需另行配置 release 签名

重新打包（首次需要先执行 `npx cap add android`）：

```bash
npm run build
npx cap add android      # 仅首次；已有 android/ 时改用 npx cap sync android
npx cap sync android
cd android
.\gradlew assembleDebug
```

APK 输出在 `android/app/build/outputs/apk/debug/app-debug.apk`。构建环境：JDK 23、Gradle 8.11.1、Android SDK 35，SDK 路径写在 `android/local.properties`（该文件不纳入版本管理）。


## 快速开始

```bash
npm install
npm run dev          # 本地开发
npm run build        # 类型检查 + 生产构建
npm run test         # 单元测试
npm run validate:bank  # 校验题库 JSON
```

生产构建产物在 `dist/`。用静态服务器托管即可，首次打开后断网仍可使用。

## 目录

```
public/banks/
  index.json                    学科清单
  network-interconnect-2026f.json  主学科题库（383 题）
  database-principles-2026f.json   数据库原理题库（79 题）
  compiler-principles-2026f.json   编译原理题库（80 题）
  notes/database-principles-2026f.json  数据库背诵卡片（145 张）
  _sample-new-subject.json      演示导入题库（10 题）
  media/image1-9.png            题库图片
src/
  data/       schema / judge / storage / bankRepository / examBuilder / stats / keypoints / recite
  hooks/      useBank / useProgress / useSettings
  components/ QuestionCard / OptionList / AnswerSheet / Layout / ...
  pages/      Home / SubjectDetail / Practice / Exam / ExamResult / WrongBook /
              Favorites / Stats / KeyPoints / Recite / Search / Settings / BankManager / QuestionEditor
tools/
  docx2json.py       run 级 docx 解析器
  docx-bianyi.py     编译原理题库解析
  gen-cards.py       数据库背诵卡片生成
  chapter-rules.json 章节关键词规则
  report.md          解析报告
  validate-bank.ts   题库校验
```

## 题库与解析

- 解析 `word/document.xml` 的 `w:r` 颜色：`EE0000 / FF0000 / C00000 / E36C0A`，或 `R≥180 && G≤90 && B≤90` 视为答案红色。
- `answerSource`：`color`（红色标注）、`explicit`（文字答案）、`derived`（题干推导）、`generated`（补充参考答案）、`none`（无标准答案）。
- `status`：`ok / need-review / answer-missing / duplicate`。
- 解析不到答案的题目标记 `answer-missing`，不计正确率；重复题只标记 `duplicate` 与 `duplicateOf`，不删除。
- 图片通过 `a:blip/@r:embed` 与 `word/_rels/document.xml.rels` 绑定，输出到 `public/banks/media/`。
- 每道题均有 `explanation` 字段（383 / 383），应用内显示在“参考答案”下方。
- 清洗规则包括全角转半角、去中文间多余空格、`RIPRIPng → RIPng`、`交按机 → 交换机`、`HDCP → DHCP`、`RouteUD → Router ID` 等。

当前主学科数据：

| 指标 | 数值 |
|---|---:|
| 总题量 | 383 |
| 单选 / 多选 / 填空 / 判断 / 简答 / 业务 | 167 / 55 / 53 / 71 / 31 / 6 |
| 单选 `answerSource=color` | 144 / 167（86.2%） |
| 单选答案为空 | 0 |
| 待复核 `need-review` | 0 |
| 待补答案 `answer-missing` | 0 |
| 重复题（保留标记） | 3 |
| media 图片 / 绑定数 | 9 / 9 |
| 业务题带图 | 6 / 6 |

第二门学科「数据库原理」（`database-principles-2026f.json`）：79 题（单选 35 / 多选 7 / 填空 5 / 判断 13 / 简答 14 / 业务 5），6 章，全部含解析；试卷蓝图 100 分（单选 20×2 + 多选 5×2 + 判断 10×1 + 填空 5×2 + 简答 5×6）。

## 判分规则

- 单选：唯一正确选项。
- 多选：默认全部选对才得分；设置中可开启“漏选计半分”（错选仍为 0）。
- 判断：`正确 / 错误`。
- 填空：逐空独立判分，忽略大小写、全角/半角、空格、连字符与中英文标点；同义答案任一命中即正确。
- 简答 / 业务：不自动判分，按“掌握 / 模糊 / 不会”自评，模拟考分别计满分 / 半分 / 0 分。
- `answer-missing`：不计正确率。

## 功能

- 首页：学科卡片、总进度、继续上次练习、待复核提示、快捷入口。
- 学科详情：题型练习、章节权重与正确率、错题 / 收藏 / 模拟考 / 复习重点 / 搜索 / 统计入口。
- 答题：顺序 / 随机 / 未做 / 错题 / 收藏 / 待复核，支持题型与章节筛选；收藏、不懂标记、答题卡、上下题、滑动翻页、自动保存进度；桌面端左右双栏。
- 随机刷题：学科详情「随机练习」每次进入都打乱顺序；答题页顶部「打乱」按钮可随时重排剩余题目，已答记录不受影响。
- 答题页底部导航条固定在视口底部（手机让开底部标签栏），平板 / 桌面横屏无需滚动即可切换上下题。
- 错题本：答错自动收录，连续答对 N 次自动移出（默认 2 次），可手动移出。
- 收藏夹：一键开练。
- 模拟考：按试卷蓝图组卷，90 分钟倒计时，答题卡，自动交卷，客观题自动判分，主观题自评计分。
- 成绩：分区得分、答卷详情、历史成绩与趋势。
- 统计：累计作答、正确率、错题、收藏、近 7 天、题型 / 章节分析。
- 复习重点：章节权重、掌握 / 理解 / 了解考点、试卷结构与综合配置重点。
- 背诵卡片：闪卡 / 挖空 / 遮罩速览三种视图，章节筛选、只背未掌握、按 1 / 3 / 7 天间隔复习；数据库原理卡片由复习大纲生成，其余学科按题目自动生成。
- 搜索：题干、选项、答案、解析全文搜索，题型筛选。
- 设置：字号 14–22、主题（跟随系统 / 浅色 / 深色）、滑动翻页、多选漏选计分、只看待复核、错题阈值、导入导出备份、清空数据。
- 题库管理：导入 JSON、导入演示学科、新建学科、导出题库、删除导入题库。
- 题库编辑：筛选、逐题编辑、批量归类章节、新增题目（导入题库）。

## 验收清单

- [x] 单选题 `answers` 为空 ≤ 5（实际 0）
- [x] `answerSource=color` 占单选题绝大多数（144 / 167，86.2%）
- [x] 9 张图片齐全且绑定数 = 9
- [x] 6 道业务题至少 5 道带图（实际 6 / 6）
- [x] 六种题型判分逻辑与单元测试（36 项测试全部通过）
- [x] 模拟考各题型分值合计 = 100（`buildExam` 测试断言）
- [x] 刷新后数据保留（Dexie / IndexedDB + localStorage 进度）
- [x] 断网可用（PWA 预缓存题库 JSON、图片与静态资源）
- [x] 导入演示学科出现新卡片
- [x] 导出 / 清空 / 导入恢复
- [x] `npm run build` 通过
- [x] `npm run test` 全绿
- [x] `npm run validate:bank` 通过

## 已知限制

- 2026-11-20 起主学科替换为更新版题库（`nc-` 前缀 id）：题目重新排序、题干修订，全部题型答案完整，`need-review` 与 `answer-missing` 均为 0；其中 13 道主观题答案为补充参考答案（`answerSource=generated`）。
- 新版题库中 4 道填空题的空位标记已统一为 `____`（`nc-blank-005 / 048 / 049 / 050`），答案未改动。
- 判断题 `judgeAnswer` 支持布尔值与 `正确 / 错误` 两种写法，应用内统一按 `正确 / 错误` 处理。
- 内置题库的编辑以本机覆盖记录保存，不修改原始 JSON；如需新增题目，请先导出题库再重新导入。
- 题库更新后题目 id 已变化，旧版本（1.1 及之前）的练习进度、错题与收藏记录无法对应到新题目。
- 数据保存在浏览器 IndexedDB。清理浏览器数据或卸载 PWA 前请先导出备份。
