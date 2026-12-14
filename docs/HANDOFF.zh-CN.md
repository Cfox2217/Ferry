# Lumno 交接文档

> 更新：2026-12-14。写给下一个接手本项目的人（或未来的自己 / agent）：
> 读完这一份，加上 README，就能直接继续干活。项目决策与协作方式另见维护者的记忆系统，
> 本文只讲仓库里查得到、以及查不到但踩过坑的东西。

## 0. 一句话现状

纯内核重构（三轮反馈驱动）已完成并发布，第一轮体验反馈（书签同步）也已修完：分支
`refactor/pure-core`（唯一分支，也是默认分支）与远端同步，最新 Release
[v1.4.5-pure.2](https://github.com/Cfox2217/Lumno/releases/tag/v1.4.5-pure.2) 对应提交 `f7c822a1`。
**下一步是等 Ethan 的下一批体验反馈**——流程与纪律见 §5。

## 1. 产品定位与功能边界

Manifest V3 Chromium 扩展，上游为 kubai087/lumno-extension v1.4.5 的深度精简重写。
只做三件事：

| 功能 | 说明 |
| --- | --- |
| 新标签页美化 | 内置 / 本地壁纸、遮罩、亚克力 / 液态玻璃材质；时钟（系统无衬线 / 衬线 / 等宽三种字体，72px 细体，冒号与秒数弱化） |
| 书签 | 多级列表视图 + 级联菜单；快捷方式行 = 某个书签文件夹的视图；右键文件夹「设为快捷方式文件夹」；WebDAV 同步（floccus XBEL 兼容，坚果云 / Nextcloud） |
| 快速搜索 | 书签 + 已打开标签页 + 直连网址 + 默认引擎搜索行；搜索行永远置顶、回车即搜、不联网联想；全局快捷键仅 `Cmd/Ctrl+Shift+K` 一个 |

明确**没有**的（README 也如此声明，勿加回）：在线壁纸、壁纸滤镜、最近访问卡片、每日一言、
站内 / 聚合 / 帮助中心搜索、网络搜索建议、黑名单、自定义快捷图标、自定义字体（扩展不带任何字体文件）、
极简模式、斜杠命令、数字快捷键、AI 搜索、标签页切换器、画中画、Firefox 支持、界面语言切换（跟随浏览器）。

仅 Chromium，界面仅简体中文与英文。

## 2. 仓库与发布状态

- 远端：`git@github.com:Cfox2217/Lumno.git`；只有 `refactor/pure-core` 一个分支，也是默认分支（`main` 与 `feat/webdav-bookmark-sync` 已于 2026-12-14 删除，两者都是它的祖先，没有提交丢失）
- 仓库名 2026-12-14 由 `Ferry` 改回 `Lumno`；旧地址 `github.com/Cfox2217/Ferry` 仍 301 跳转
- 纯内核三轮改造共 25 个提交（`95b0bb63..79cb0ef2`）；最近两轮的 16 个：

  ```
  099a6810  search 行置顶 + 删低频快捷键（R2-P1）
  163f03c4  删帮助页脚 / 更新日志 / 极简模式 / 低频设置（R2-P2）
  7be2f008  全扩展系统字体（R2-P3）
  ab86b49b  删壁纸滤镜引擎（R2-P4）
  28a41f28  书签只留多级列表视图（R2-P5）
  3d830a73  右键「设为快捷方式文件夹」（R2-P5b）
  b94f67bc  书签区移到快捷方式下方（R2-P6）
  a40f06a9  删底部 dock 机制（R2-P6）
  56619edb  死文案 / 孤儿模块清扫（R2-P7）
  84b2858a  README 重写（R2-P7）
  1248cda8  Firefox 兼容残留清干净（R3，净删约 965 行）
  625e27e8  删语言设置（迁移 v15）/ 删版本号 / 标签页标题（R3）
  4fd3fdd8  设置页全部行对齐同一网格 + 清设置页死样式（R3）
  ba428500  「书签」标题跟随壁纸取墨（R3）
  c821cc97  时钟重做：系统字体 + 显示级排版（R3，迁移 v16）
  79cb0ef2  标题拼写 LumnoTab 修正（R3）
  ```

- 上述重构之后的代码提交 3 个：`a6d8bec2` 锁过期判定加兜底、`81581616` 账号同步检测与提示、`f7c822a1` 首次同步以云端为准；其余为文档提交（README 重写、仓库改名、分支清理）
- Release：最新 `v1.4.5-pure.2`（提交 `f7c822a1`），附件 `lumno-chrome-v1.4.5-pure.2.zip`（13 MB）；上一版 `v1.4.5-pure.1`（提交 `79cb0ef2`）。命名约定见 §5
- 工作区干净；`.zcode/` 由 `.git/info/exclude` 本地排除，临时脚本不入库

门禁基线（`-pure.2` 发布时）：**311 个测试文件 / 2200 用例全绿；check:static 0 错误 / 222 警告；
语言包每语言 336 键；12 个构建入口；设置迁移 v16；dist 约 25 MB**。
任何改动后不允许低于这个水位（警告数不增、用例不减）。

## 3. 架构速览（改哪去哪找）

- `src/domain/` — 纯逻辑。`settings/` 是设置体系核心：`define.ts` 的 `defineSetting`（area：preferences / device / session / page / tab），`registry.ts`、`removed.ts`（已删设置键登记）、`migrations.ts`（当前 v16，下一个是 v17）、`newtab-time.ts`（时钟设置与三种字体定义）
- `src/newtab/` — 新标签页。`app/context.ts` 组装 part；`features/appearance/*` 各外观 part；`wallpaper/wallpaper-adaptive-tone.ts` 是壁纸取墨引擎（文字/控件墨色跟随壁纸明暗，文字元素须注册为取色目标，见 `dom/adaptive-tone-targets.ts`）；`top-content/top-content.ts` + `react/wordmark.tsx` 是品牌字 / 时钟；`bookmarks/`、`shortcuts/`、`styles/`
- `src/options/` — 设置页（构建产物在 `src/options/options.html`，**不是仓库根的 options.html**）。行模型在 `react/settings-rows-view.tsx`，外观页行定义在 `features/appearance/newtab-look-rows.ts`，样式在 `options.css`
- `src/overlay/` — 网页聚焦搜索浮层（注入页）
- `src/background/` — service worker；`bookmark-sync/`（WebDAV / XBEL）、搜索、favicon。同步内部：`webdav.ts` 传输与锁、`service.ts` 一次同步的编排（`applyFirstSyncStash` 是首次同步的搬移）、`local-bookmarks.ts` 本地读写与 `stashLocalTree`、`store.ts` 状态/映射/缓存
- `src/domain/bookmark-sync/` — 纯逻辑：`engine.ts` 三路合并、`pairing.ts` 配对、`lock.ts` 取锁过期判定、`account-sync.ts` 账号同步检测、`xbel.ts` / `tree.ts` / `mappings.ts` / `config.ts`
- `src/shared/` — `i18n/surface-locale.ts`（语言跟随 `chrome.i18n.getUILanguage()`，zh* → zh_CN，其余 → en）、UI 组件、`tokens.css`（系统字体栈 `--lumno-font-sans` 唯一来源）
- `tests/` — `pages/`（jsdom 整页测试）、`repo/`（仓库守护测试：locale 死键、迁移清单、样式守护等）、`e2e/`（CDP 真机驱动，`driver/browser.ts` + `flow.ts`）
- 语言包 `_locales/{zh_CN,en}/messages.json`，当前每语言 336 键

## 4. 开发与验证手册

```sh
npm install
npm run build              # 产物 dist/chrome/，12 个入口
npm run typecheck          # tsc 双 tsconfig
npm test                   # domain/platform/dom/repo 四个项目（不含 e2e）
npm run check:static       # 语法 / locale / manifest / lint；0 错误，警告 ≤222
npm run check:locales:strict
npm run smoke              # build + 真机 Chromium e2e（surfaces）
npm run test:e2e           # 全部真机 e2e
```

**本地体验**：`chrome://extensions` 开发者模式加载 `dist/chrome`。

**真机 e2e 驱动**（`tests/e2e/`）：headless Chrome + 原生 CDP（非 Playwright）。
常用 API：`browser.openPage / browser.cdp.send / browser.worker.evaluate`、
`page.evaluate / page.waitFor / page.click / page.type`。

**视觉改动的验证配方**（这三轮反复使用，好用）：

1. 写临时脚本 `zz-*.test.ts` 放进 `tests/e2e/`，跑
   `npx vitest run --config vitest.config.ts --project e2e tests/e2e/zz-xxx.test.ts`，
   用 `Page.captureScreenshot`（细节用 `clip` + `scale: 2` 放大）出图，必要时用 PIL 量像素定参数。
   **用完即删，并确认 `git status` 干净。**
2. 种设置：在 worker 里 `chrome.storage.local.set({ [SETTINGS.xxx.key]: value })`；
   新 profile 里 local 和 sync 都写更稳；更稳的做法是**在已打开的页面里写 storage 让页面自己跟随**，避免重载的慢启动抖动。
3. 走过的坑：`waitFor` 表达式必须返回布尔值（返回 DOM 节点会报链条过长）；新开 headless 页偶尔慢启动，要重试；
   右键菜单前要重新量元素坐标并用 `checkVisibility()` 确认菜单还开着；快捷方式磁贴的名称在 `aria-label` 不在文本；
   本机 grep 是 ugrep，glob 语法略有差异。

## 5. 改动纪律（必须遵守，维护者的硬要求）

1. **每个阶段门禁全绿才 commit**（typecheck → build → test → check:static → smoke 视阶段取舍，收尾必须全量）；**从不主动 push**，push / 发 release 都要 Ethan 明确发话
2. **删功能 = 连根删**：逻辑、资源、文案（两语言包）、样式、测试一起删，不留"以后可能用"；语言包死键零容忍（`tests/repo/locale-messages-usage.test.ts` 守护，allow-list 为空）
3. 删设置项的标准流程：删定义与读取 → 控件删除 → 键登记进 `domain/settings/removed.ts` → `migrations.ts` 新增下一个版本号（当前 v16）→ 同步更新 migrations / registry / storage-data-safety 测试
4. commit message：英文祈使句 + 范围前缀（`refactor(scope):` / `fix(scope):` / `feat(scope):` / `docs:`），署名 Ethan <245093115+Cfox2217@users.noreply.github.com>
5. **版本与 release**：manifest 版本仍为 1.4.5（未动）；release tag 用 `v1.4.5-pure.N` 递增（下一个 `-pure.3`）。发版配方：`npm run build` → `cd dist/chrome && zip -qr <file>.zip . -x ".*"`（manifest 必须在 zip 根）→ `gh release create <tag> <zip> --target refactor/pure-core --notes-file notes.md`
6. 处理 Ethan 反馈轮的节奏：先复述意图对齐 → 可删项按主题打包成多选让他勾（效率最高）→ 分阶段实施，每阶段一个提交 → 视觉改动全部截图验证 → 最后全门禁 + 构建 + （他发话后）release

## 6. 已知限制与未验证项

- 时钟的衬线 / 等宽只在 macOS 实测（New York / SF Mono）；Windows 会回落到 Palatino Linotype / Cascadia Mono / Consolas，**观感未验证**
- manifest 版本号与上游同为 1.4.5，与上游的 v1.4.5 是两个东西，靠 release tag 区分
- **Chrome 账号书签同步与扩展同步并行会产生重复**：Chrome 按条目、按 sync GUID 登记，不按 URL 去重；公司机器断网期间新建的书签只有扩展这一条通道有身份，Chrome 一旦恢复就会把同一份内容登记成第二条。扩展**无法**代为关闭账号同步（没有对应 API），只能在设置页检测并提示，需手动在 `chrome://settings/syncSetup` 关掉「书签」
- 首次同步只有"云端为准"一种策略，没有"以本地为准覆盖云端"；触发条件是 `lastSync === 0`、服务器文件非空、镜像文件夹有内容。搬移只移动不删除，**没有自动回滚**——中途失败时书签仍在那个日期文件夹里
- 账号同步检测读 Chrome 的 `syncing` 标记，不上报该标记的环境一律不告警（宁漏不误报）
- 明确不做：导入 / 导出（Ethan 决定用浏览器自带）；服务器端快照备份（WebDAV 厂商自带历史版本）
- 未做视觉验证的两处界面：设置页的账号同步告警行、首次同步的搬移提示（真实 profile 里命中不了触发条件）
- 历史遗留候选（Ethan 未点名，勿擅自做）：搜索引擎双轨统一（回车走浏览器默认接口 vs 浮层走"自动学习上次引擎"）、双 Tab 作用域菜单（只剩书签一项）、设置页外观标签与新标签页面板双入口重复

## 7. 当前待办

1. **等 Ethan 的下一批体验反馈**（12-14 已处理完第一轮：锁过期兜底、首次同步以云端为准、账号同步提示，并发出 `-pure.2`）
2. 按需发 `v1.4.5-pure.3`
3. 已明确不做：导入 / 导出（用浏览器自带）；服务器端快照备份（WebDAV 厂商自带历史版本）
4. 待定：`docs/README.zh-CN.md` 是否保留——根 README 已重写为"衍生项目背景"，两份内容有重叠

## 8. 安全注意

- WebDAV 应用密码只存在本机 storage，除用户的 WebDAV 服务器外不发往任何地方；**任何凭证永不入仓库、不入日志、不入文档**
- 仓库远端与 release 均为公开可见，写文档 / notes 时不要带任何账号信息
