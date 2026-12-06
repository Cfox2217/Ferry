# Lumno: Bookmark New Tab for Chrome

A minimal Manifest V3 extension for Chromium browsers. It replaces the New Tab with a clean wallpaper page and one job: **bookmarks, quick search, and WebDAV bookmark sync**.

## Features

- **Quick search** — one global shortcut (`Cmd/Ctrl+Shift+K`). Searches bookmarks and open tabs; the default engine's search action is the first search row, so Enter runs it, while a typed address or browser-page keyword opens directly from its own row above. There are no network search suggestions.
- **Bookmarks** — the New Tab grid shows the bookmarks bar as a multi-level list. Clicking a folder opens a cascading menu; the grid pages, and every item has a context menu. Right-click a folder and choose **Use as shortcuts folder** (设为快捷方式文件夹) to make the shortcut row show that folder.
- **Shortcut row** — a view of one bookmark folder. Reordering it, dropping a bookmark into it, or dragging a tile back to the grid are `chrome.bookmarks.move` operations.
- **New Tab beauty** — built-in and local wallpapers, a dimming overlay, acrylic or liquid-glass surfaces, and a clock set light at display size in the system's own sans, serif or monospace. The interface and the clock use system fonts; the extension ships none.
- **Bookmark sync** — WebDAV only, compatible with floccus XBEL files. Point it at Nutstore/Jianguoyun, Nextcloud, or your own WebDAV server from Settings → Bookmark sync.
- **Chromium only, Simplified Chinese and English only.**

There are no online wallpapers, wallpaper filters, recent-site cards, daily quotes, site-search prefixes, aggregate search, help-center search, network search suggestions, blacklists, custom shortcut icons, custom fonts, minimal mode, slash commands, number shortcuts, AI search, tab switcher, picture-in-picture, or Firefox build.

## Install (unpacked)

1. Run `npm install`.
2. Run `npm run build`.
3. Open `chrome://extensions`, enable Developer mode, and load `dist/chrome` as an unpacked extension.

## Develop

```sh
npm run check:static   # syntax, locales, types, manifest, lint
npm test               # build and all Vitest projects
npm run test:e2e       # CDP end-to-end tests in a local Chrome
```

## Bookmark sync

Settings → Bookmark sync. Choose the local bookmark folder to mirror, enter the WebDAV URL, account, and app password, and set the sync interval. The file on the server is a standard XBEL document; Lumno keeps the format readable by floccus. Sync is off until configured.

The WebDAV password is stored locally on this device and is never sent anywhere except your WebDAV server.

## License

GPL-3.0. See [LICENSE](LICENSE).
