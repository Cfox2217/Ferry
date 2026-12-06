# Lumno：Chromium 书签新标签页

一个精简的 Manifest V3 Chromium 扩展。它只做三件事：**新标签页美化、书签显示与管理、快速搜索**，并支持 WebDAV 书签同步。

## 功能

- **快速搜索**：一个全局快捷键（`Cmd/Ctrl+Shift+K`）。搜索书签和已打开标签页；输入网址直接打开，其他内容交给默认搜索引擎。
- **书签显示与管理**：分页书签网格、文件夹、拖拽、右键菜单、重命名、删除和移动。所有修改都是浏览器原生书签操作。
- **快捷方式行**：显示设置中选择的一个书签文件夹。行内排序、把书签拖进来、把行内磁贴拖回书签网格，都是 `chrome.bookmarks.move`。
- **新标签页美化**：内置与本地壁纸、壁纸特效、亚克力/液态玻璃、可配置时钟。
- **书签同步**：仅 WebDAV，兼容 floccus 的 XBEL 格式。可在“设置 → 书签同步”中连接坚果云、Nextcloud 或自建 WebDAV。
- **仅 Chromium，仅简体中文与英文。**

不再包含在线壁纸、最近访问卡片、每日一言、站内搜索前缀、聚合搜索、帮助中心搜索、黑名单、自定义快捷图标、AI 搜索、标签页切换器、画中画或 Firefox 构建。

## 安装（开发者模式）

1. 运行 `npm install`。
2. 运行 `npm run build`。
3. 打开 `chrome://extensions`，启用开发者模式，加载 `dist/chrome`。

## 开发

```sh
npm run check:static   # 语法、语言文件、类型、manifest、lint
npm test               # 构建并运行全部 Vitest 项目
npm run test:e2e       # Playwright/CDP 端到端测试
```

## 书签同步

在“设置 → 书签同步”中选择要镜像的本地书签文件夹，填入 WebDAV 地址、账号和应用密码，设置同步间隔。服务器上的文件是标准 XBEL 文档，保持与 floccus 兼容。未配置时不会同步。

WebDAV 密码只保存在本机，除你的 WebDAV 服务器外不会发送到任何地方。

## 许可证

GPL-3.0，见 [LICENSE](../LICENSE)。
