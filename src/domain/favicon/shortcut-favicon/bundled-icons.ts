// The bundled artwork for the sites shortcut tiles are pinned to.
import { lookup } from './persisted';

// The search sites the artwork stands for, by the key the artwork tables
// name: their home page, so a shortcut to the site finds its tile.
const PROVIDER_SITES: Readonly<Record<string, string>> = Object.freeze({
  yt: 'https://www.youtube.com/',
  bb: 'https://search.bilibili.com/',
  gh: 'https://github.com/',
  sf: 'https://stackoverflow.com/',
  mdn: 'https://developer.mozilla.org/',
  npm: 'https://www.npmjs.com/',
  hf: 'https://huggingface.co/',
  gs: 'https://scholar.google.com/',
  ss: 'https://www.semanticscholar.org/',
  maps: 'https://www.google.com/maps/',
  gpt: 'https://chatgpt.com/',
  gm: 'https://gemini.google.com/',
  dbai: 'https://www.doubao.com/',
  qw: 'https://www.qianwen.com/',
  yb: 'https://yuanbao.tencent.com/',
  mx: 'https://chat.minimax.io/',
  ds: 'https://chat.deepseek.com/',
  kimi: 'https://www.kimi.com/',
  cp: 'https://copilot.microsoft.com/',
  grok: 'https://grok.com/',
  qwen: 'https://chat.qwen.ai/',
  ais: 'https://aistudio.google.com/',
  af: 'https://chat.antafu.com/',
  pplx: 'https://www.perplexity.ai/',
  metaso: 'https://metaso.cn/',
  felo: 'https://felo.ai/',
  bd: 'https://www.baidu.com/',
  bi: 'https://www.bing.com/',
  gg: 'https://www.google.com/',
  kg: 'https://kagi.com/',
  ddg: 'https://duckduckgo.com/',
  br: 'https://search.brave.com/',
  eco: 'https://www.ecosia.org/',
  sg: 'https://www.sogou.com/',
  yh: 'https://search.yahoo.com/',
  yx: 'https://yandex.com/',
  sm: 'https://m.sm.cn/',
  ybs: 'https://so.qq.com/',
  zh: 'https://www.zhihu.com/',
  db: 'https://www.douban.com/',
  jj: 'https://juejin.cn/',
  wx: 'https://weixin.sogou.com/',
  tb: 'https://s.taobao.com/',
  tm: 'https://list.tmall.com/',
  tw: 'https://x.com/',
  rd: 'https://www.reddit.com/',
  wb: 'https://s.weibo.com/',
  xhs: 'https://www.xiaohongshu.com/',
  dy: 'https://www.douyin.com/',
  jd: 'https://search.jd.com/',
  wk: 'https://en.wikipedia.org/',
  zw: 'https://zh.wikipedia.org/',
  lm: 'https://lumno.kubai.design/'
});
// Shortcuts supply their own themed tile. The bundled artwork is the
// original without the background and rounded mask baked into a tile.
const SHORTCUT_PINNED_ICON_ASSETS: Readonly<Record<string, string>> = Object.freeze({
  yt: 'assets/images/site-search/glyph-yt.svg',
  bb: 'assets/images/site-search/glyph-bb.svg',
  gh: 'assets/images/site-search/glyph-gh.svg',
  sf: 'assets/images/site-search/glyph-sf.svg',
  mdn: 'assets/images/site-search/glyph-mdn.svg',
  npm: 'assets/images/site-search/glyph-npm.svg',
  hf: 'assets/images/site-search/glyph-hf.png',
  gs: 'assets/images/site-search/glyph-gs.png',
  ss: 'assets/images/site-search/glyph-ss.svg',
  maps: 'assets/images/site-search/glyph-maps.png',
  gpt: 'assets/images/site-search/glyph-gpt.svg',
  gm: 'assets/images/site-search/glyph-gm.svg',
  dbai: 'assets/images/site-search/glyph-dbai.png',
  qw: 'assets/images/site-search/glyph-qw.png',
  yb: 'assets/images/site-search/glyph-yb.svg',
  mx: 'assets/images/site-search/glyph-mx.png',
  ds: 'assets/images/site-search/glyph-ds.svg',
  kimi: 'assets/images/site-search/glyph-kimi.svg',
  cp: 'assets/images/site-search/glyph-cp.svg',
  grok: 'assets/images/site-search/glyph-grok.svg',
  qwen: 'assets/images/site-search/glyph-qwen.svg',
  ais: 'assets/images/site-search/glyph-ais.svg',
  af: 'assets/images/site-search/glyph-af.png',
  pplx: 'assets/images/site-search/glyph-pplx.svg',
  metaso: 'assets/images/site-search/glyph-metaso.png',
  felo: 'assets/images/site-search/glyph-felo.svg',
  bd: 'assets/images/site-search/glyph-bd.svg',
  bi: 'assets/images/site-search/glyph-bi.svg',
  gg: 'assets/images/site-search/glyph-gg.svg',
  kg: 'assets/images/site-search/glyph-kg.png',
  ddg: 'assets/images/site-search/glyph-ddg.svg',
  br: 'assets/images/site-search/glyph-br.svg',
  eco: 'assets/images/site-search/glyph-eco.svg',
  sg: 'assets/images/site-search/glyph-sg.svg',
  yh: 'assets/images/site-search/glyph-yh.svg',
  yx: 'assets/images/site-search/glyph-yx.svg',
  sm: 'assets/images/site-search/glyph-sm.png',
  ybs: 'assets/images/site-search/glyph-ybs.svg',
  zh: 'assets/images/site-search/glyph-zh.png',
  db: 'assets/images/site-search/glyph-db.svg',
  jj: 'assets/images/site-search/glyph-jj.svg',
  wx: 'assets/images/site-search/glyph-wx.svg',
  tb: 'assets/images/site-search/glyph-tb.png',
  tm: 'assets/images/site-search/glyph-tm.png',
  tw: 'assets/images/site-search/glyph-tw.svg',
  rd: 'assets/images/site-search/glyph-rd.png',
  wb: 'assets/images/site-search/glyph-wb.png',
  xhs: 'assets/images/site-search/glyph-xhs.png',
  dy: 'assets/images/site-search/glyph-dy.png',
  jd: 'assets/images/site-search/glyph-jd.png',
  wk: 'assets/images/site-search/glyph-wk.svg',
  zw: 'assets/images/site-search/glyph-zw.svg',
  lm: 'assets/images/site-search/glyph-lm.png'
});
// A site's search often runs on its own subdomain (search.bilibili.com),
// so list the hosts people actually save as shortcuts for the same brand.
const SHORTCUT_ICON_SITE_HOSTS: Readonly<Record<string, readonly string[]>> = Object.freeze({
  yt: Object.freeze(['m.youtube.com', 'youtu.be']),
  bb: Object.freeze(['bilibili.com', 'm.bilibili.com', 'space.bilibili.com']),
  maps: Object.freeze(['maps.google.com']),
  gpt: Object.freeze(['chat.openai.com']),
  ds: Object.freeze(['deepseek.com']),
  kimi: Object.freeze(['kimi.moonshot.cn']),
  cp: Object.freeze(['copilot.microsoft.com']),
  bd: Object.freeze(['m.baidu.com']),
  bi: Object.freeze(['cn.bing.com']),
  gg: Object.freeze(['google.com.hk']),
  yh: Object.freeze(['yahoo.com']),
  yx: Object.freeze(['yandex.ru', 'ya.ru']),
  sm: Object.freeze(['sm.cn']),
  zh: Object.freeze(['zhuanlan.zhihu.com']),
  db: Object.freeze(['movie.douban.com', 'book.douban.com', 'music.douban.com']),
  tb: Object.freeze(['taobao.com']),
  tm: Object.freeze(['tmall.com']),
  tw: Object.freeze(['twitter.com']),
  rd: Object.freeze(['old.reddit.com']),
  wb: Object.freeze(['weibo.com', 'm.weibo.cn']),
  jd: Object.freeze(['jd.com']),
  wk: Object.freeze(['wikipedia.org', 'en.m.wikipedia.org']),
  zw: Object.freeze(['zh.m.wikipedia.org'])
});
// Products that share a host with another site only own their section.
const SHORTCUT_ICON_PATH_SCOPES: Readonly<Record<string, string>> = Object.freeze({
  maps: '/maps'
});

function getHttpHost(url: unknown): string {
  try {
    const parsed = new URL(String(url || ''));
    return /^https?:$/.test(parsed.protocol)
      ? parsed.hostname.toLowerCase().replace(/^www\./, '') : '';
  } catch (_error) {
    return '';
  }
}

// The bundled artwork for a shortcut to one of the sites, or ''.
function getBundledShortcutIconAssetPath(pageUrl: unknown): string {
  const host = getHttpHost(pageUrl);
  if (!host) {
    return '';
  }
  const pathname = new URL(String(pageUrl)).pathname;
  const matchesSiteHost = (key: string): boolean => {
    const scope = lookup(SHORTCUT_ICON_PATH_SCOPES, key);
    return getHttpHost(PROVIDER_SITES[key]) === host &&
      (!scope || pathname === scope || pathname.startsWith(`${scope}/`));
  };
  const candidates = Object.keys(SHORTCUT_PINNED_ICON_ASSETS).filter((key) => (
    matchesSiteHost(key) || (lookup(SHORTCUT_ICON_SITE_HOSTS, key) || []).includes(host)
  ));
  // A path-scoped product (Google Maps) wins inside its section; elsewhere
  // on a shared host the site's own artwork applies.
  const key = candidates.find((item) => lookup(SHORTCUT_ICON_PATH_SCOPES, item)) || candidates[0];
  return lookup(SHORTCUT_PINNED_ICON_ASSETS, key) || '';
}

export {
  getBundledShortcutIconAssetPath
};
