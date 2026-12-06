# Lumno: Bookmark New Tab for Chrome

A minimal Manifest V3 extension for Chromium browsers. It replaces the New Tab with a clean wallpaper page and one job: **bookmarks, quick search, and WebDAV bookmark sync**.

## Features

- **Quick search** — one global shortcut (`Cmd/Ctrl+Shift+K`). Results come from bookmarks and open tabs; a typed URL opens directly, and anything else searches with the default engine.
- **Bookmark display and management** — a paged bookmark grid with folders, drag and drop, context menus, rename, delete, and move. Every change is a normal browser bookmark change.
- **Shortcut row** — a view of one bookmark folder chosen in Settings. Reordering the row, dropping a bookmark into it, or dragging a row tile back to the grid are `chrome.bookmarks.move` operations.
- **New Tab beauty** — built-in and local wallpapers, wallpaper effects, acrylic or liquid-glass surfaces, and a configurable clock.
- **Bookmark sync** — WebDAV only, compatible with floccus XBEL files. Point it at Nutstore/Jianguoyun, Nextcloud, or your own WebDAV server from Settings → Bookmark sync.
- **Chromium only, Simplified Chinese and English only.**

There are no online wallpapers, recent-site cards, daily quotes, site-search prefixes, aggregate search, help-center search, blacklists, custom shortcut icons, AI search, tab switcher, picture-in-picture, or Firefox build.

## Install (unpacked)

1. Run `npm install`.
2. Run `npm run build`.
3. Open `chrome://extensions`, enable Developer mode, and load `dist/chrome` as an unpacked extension.

## Develop

```sh
npm run check:static   # syntax, locales, types, manifest, lint
npm test               # build and all Vitest projects
npm run test:e2e       # Playwright/CDP end-to-end tests
```

## Bookmark sync

Settings → Bookmark sync. Choose the local bookmark folder to mirror, enter the WebDAV URL, account, and app password, and set the sync interval. The file on the server is a standard XBEL document; Lumno keeps the format readable by floccus. Sync is off until configured.

The WebDAV password is stored locally on this device and is never sent anywhere except your WebDAV server.

## License

GPL-3.0. See [LICENSE](LICENSE).
