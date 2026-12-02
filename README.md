# 地图探险家 · 地图学刷题（网页版）

> **线上地址**：<https://zsh-ynnu.github.io/map-explorer-web/>
> **代码仓库**：<https://github.com/zsh-ynnu/map-explorer-web>
> 已部署在 GitHub Pages（公开仓库 + 公开访问），手机和电脑都能直接打开。

这是一个**纯静态网页**，由原来的原生微信小程序改造而来。不需要服务器、不需要数据库、不需要 Node 环境，
把整个文件夹上传到 GitHub Pages（或任何静态托管）就能用。

原来的小程序代码（`../MapExplorerMiniProgram/`）和后端（`../MapQuizWeb/`）都保留在原处，没有删除。

---

## 1. 和小程序版的区别

| | 小程序版 | 这个网页版 |
|---|---|---|
| 运行环境 | 微信开发者工具 / 微信内 | 任意浏览器 |
| 后端 | 需要 Node 服务（`MapQuizWeb`） | **不需要**，题库打包在前端 |
| 账号 | 微信登录（`wx.login`） | 取一个昵称即可，无账号 |
| 数据保存 | 服务端 `data/db.json` | 浏览器 `localStorage`（只存本机） |
| 排行榜 | 有（全班共享） | **已移除**（静态网页无法共享数据） |
| 管理员后台 | 有（发章节、增删题） | **已移除** |
| 章节解锁 | 管理员"发布"章节 | 完成上一章自动解锁下一章 |
| 页面 | 大厅 / 闯关 / 收藏 / 排行 / 我的 | 大厅 / 闯关 / 收藏 / 我的 |

### 保留的原版功能

- 586 道题、8 个章节，单选 / 多选 / 判断 / 填空 / 问答五种题型
- 逐题判分、答案解析、题目配图
- 积分规则：每次作答 +1，答对再 +2，问答题提交 +2
- 每 20 积分兑换 1 枚地图碎片，集齐 12 枚拼合完整地图
- 错题自动收录，可在「我的 → 错题航标」复习
- 全部章节通关后开放「随机挑战」

### 与原版不同的两个地方（重要）

1. **答题范围**：原小程序每场只抽章节里前 8 道客观题，导致超过 8 题的章节永远无法判定"完成"，
   也就永远解锁不了自由探索。网页版改为按顺序走完整章（含问答题），章节可以真正通关。
2. **问答题**：原小程序答题流程里跳过了问答题，网页版会正常出现。提交后不做自动判分，
   直接展示参考要点，按"参与分"计 2 分。

---

## 2. 本地预览

**方式一（推荐）**：双击 `本地预览.bat`，会自动打开浏览器访问 `http://127.0.0.1:5173/`。
需要本机装有 Node.js。

**方式二**：命令行里执行

```bash
node tools/serve.mjs 5173
```

> ⚠️ 不要直接双击 `index.html`。浏览器对 `file://` 有安全限制，读不到 `data/questions.json`，
> 页面会提示"题库加载失败"。必须通过本地服务器或部署后的网址访问。

---

## 3. 部署到 GitHub Pages

### 第 1 步：新建仓库

1. 登录 [GitHub](https://github.com)。
2. 右上角 **+** → **New repository**。
3. Repository name 随便起，例如 `map-explorer`，选择 **Public**，**不要**勾选 "Add a README file"。
4. 点 **Create repository**。

### 第 2 步：上传文件

把 **本文件夹（`map-explorer-web`）里面的全部内容**上传到仓库**根目录**：

- `index.html`、`README.md`、`package.json`、`.nojekyll`、`本地预览.bat`
- `css/`、`js/`、`data/`、`assets/` 四个目录

⚠️ 注意：
- 上传的是**文件夹里面的东西**，不是把 `map-explorer-web` 这个文件夹整个塞进去（否则网址会多一层路径也能用，但配置更麻烦）。
- `.nojekyll` 是空文件，用来告诉 GitHub Pages 不要用 Jekyll 处理这个站点。Windows 资源管理器默认隐藏以 `.` 开头的文件，上传时注意别漏。
- 网页上传方式：仓库页面 → **Add file** → **Upload files** → 把文件拖进去 → **Commit changes**。

### 第 3 步：开启 Pages

1. 仓库页面 → **Settings** → 左侧 **Pages**。
2. **Source** 选 **Deploy from a branch**。
3. **Branch** 选 `main`，目录选 `/ (root)`，点 **Save**。
4. 等 1～2 分钟，刷新页面，顶部会出现
   `Your site is live at https://<用户名>.github.io/<仓库名>/`。
5. 用手机或电脑打开这个网址即可。

### 第 4 步：以后更新

改了题库或代码，重新上传覆盖对应文件，等 1～2 分钟自动生效。

---

## 4. 更新题库

题库在 `data/questions.json`，它是**生成**出来的，不要手改。正确做法：

1. 修改上级目录的 `../question_bank.json`（题库原文）；
2. 如果改了问答题参考答案，同步修改 `../MapQuizAssistant/.../EssayAnswerBank.kt`；
3. 在这个目录执行：

```bash
node tools/build-data.mjs
```

它会重新生成 `data/questions.json`，并检查配图是否齐全。

新增题目如果带配图，把图片按 `题目ID_xxx.jpg` 命名放进 `../question_images/`，
再执行 `python tools/prepare-assets.py`（需要 Pillow）把图片压缩复制到 `assets/question_images/`。

---

## 5. 数据与限制（务必了解）

**数据存在浏览器里**：

- 换一台设备、换一个浏览器、或者清理浏览器数据，**进度都会丢失**。
- 不同学生用同一台电脑的同一个浏览器，会**共用一份进度**。如果要做班级使用，建议每人用自己的设备/浏览器。
- 可以在「我的 → 导出学习档案」导出 JSON 交给老师汇总。

**纯前端防不住作弊**：题目答案必须下发到浏览器才能即时判分，懂技术的学生可以在开发者工具里看到答案。
如果需要一个"防作弊"的版本，只能用原来的 `MapQuizWeb` 服务端方案。

**没有了的功能**：排行榜、管理员后台、跨设备同步。这些都需要服务器。

---

## 6. 目录结构

```
map-explorer-web/
├── index.html              页面外壳（根字号、底部导航）
├── 本地预览.bat            本地预览脚本
├── .nojekyll               GitHub Pages 配置
├── package.json            仅用于本地脚本（没有依赖）
├── css/
│   ├── app.css             全局样式、底部导航、弹窗、轻提示
│   └── pages.css           各页面样式
├── js/
│   ├── main.js             入口、哈希路由
│   ├── logic.js            判分 / 积分 / 进度（纯函数，有单元测试）
│   ├── bank.js             题库加载与索引
│   ├── store.js            localStorage 读写
│   ├── ui.js               提示 / 弹窗 / 转义
│   └── pages/              6 个页面
├── data/
│   └── questions.json      题库（由 tools/build-data.mjs 生成）
├── assets/
│   ├── exploration-map.jpg 首页世界地图
│   ├── map.jpg             收藏页地图底图
│   └── question_images/    26 张题目配图
└── tools/
    ├── build-data.mjs      生成题库数据
    ├── prepare-assets.py   压缩并复制配图
    ├── test-logic.mjs      判分逻辑单元测试
    └── serve.mjs           本地静态服务器
```

### 开发命令

```bash
node tools/build-data.mjs   # 重新生成题库
node tools/test-logic.mjs   # 跑判分逻辑测试（28 项）
node tools/serve.mjs 5173   # 本地预览
```

---

## 7. 关于国内访问

GitHub Pages 的地址（`xxx.github.io`）在国内**可能很慢或打不开**。
如果学生反馈加载不出来，可以把这个文件夹**原样**放到任何静态托管上，代码一行都不用改：

- 学校自己的服务器（Nginx 指向这个目录即可）
- 阿里云 OSS / 腾讯云 COS 的静态网站托管
- Gitee Pages（需实名）
- Vercel / Netlify

只要保证 `index.html` 在网站根目录、目录结构不变即可。

---

## 8. 版权与合规提醒

- 页面保留了原版署名：**网页版权属于 Henry Zhang，试题来源于网络**。
- 题库版权：这 586 道题如果来源于网络，面向不特定学生公开发布存在著作权风险；
  自用或校内小范围使用风险较小，公开传播前请确认来源与授权。
- 题目里的地图配图：如涉及中国全图，按自然资源部要求应使用标准地图并标注审图号。
  本项目配图沿用原题库，上线公开前建议核对一遍。
