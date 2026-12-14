# Lumno（精简重写版）

对 [kubai087/lumno-extension](https://github.com/kubai087/lumno-extension) v1.4.5 的一次深度精简重写。**这里不是原项目**——原项目的功能、维护与下载都在上游仓库。

## 它做什么

一个 Manifest V3 Chromium 扩展，把新标签页换成一张干净的书签页，只保留三件事：

- **新标签页美化**：内置壁纸、遮罩、亚克力或液态玻璃材质，时钟用系统自身的无衬线、衬线或等宽字体显示
- **书签**：多级列表视图、级联菜单、快捷方式行，以及 WebDAV 同步（兼容 floccus 的 XBEL，支持坚果云 / Nextcloud / 自建）
- **快速搜索**：一个全局快捷键搜书签、已打开标签页和直连地址；搜索行置顶、回车即搜，不做网络联想

仅 Chromium；界面仅简体中文与英文，语言跟随浏览器。

## 相对上游改了什么

- **大幅删减**：在线壁纸、壁纸滤镜、最近访问卡片、每日一言、聚合搜索与站内搜索前缀、网络搜索建议、黑名单、自定义快捷图标、极简模式、斜杠命令、数字快捷键、AI 搜索、标签页切换器、画中画、Firefox 构建、界面语言切换等低频或失效功能全部移除
- **全部改用系统字体**：扩展自身不再携带任何字体文件，界面与时钟都跟随系统
- **书签只保留多级列表视图**，去掉其余视图切换
- **用 WebDAV 书签同步取代原来的设置同步**：设置只留在本机，跨设备只同步书签
- **设置页所有行对齐到同一网格**

## 版本

发布在 [Releases](https://github.com/Cfox2217/Lumno/releases)，tag 形如 `v1.4.5-pure.N`。manifest 里的版本号与上游同为 1.4.5，两者不是同一个东西，靠 tag 区分。

## 安装（开发者模式）

```sh
npm install
npm run build
```

打开 `chrome://extensions`，开启右上角"开发者模式"，加载 `dist/chrome`。

## 开发

```sh
npm run check:static   # 语法、语言文件、类型、manifest、lint
npm test               # 构建并运行全部 Vitest 项目
npm run test:e2e       # 在本机 Chrome 中运行 CDP 端到端测试
```

## 许可证

GPL-3.0，见 [LICENSE](LICENSE)。本项目是上游 GPL-3.0 项目的衍生版本，保留其版权与许可；第三方组件声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
