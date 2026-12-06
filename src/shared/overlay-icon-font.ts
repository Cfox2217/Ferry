// The icon face the search overlay draws with. Chrome ignores @font-face
// rules inside shadow roots, so the face is declared on the host document,
// under a Lumno-specific family name so it can neither restyle host elements
// nor replace a page's own "Remix Icon" face. The overlay's stylesheets then
// re-point its icon classes at "lumno-remixicon".
//
// A registered face downloads nothing until an icon needs it, so declaring it
// costs the page nothing while the overlay is closed.

// Resolves a path inside the extension to its URL.
type AssetUrlResolver = (assetPath: string) => string;

interface OverlayFontFace {
  family: string;
  url: string;
  descriptors: FontFaceDescriptors;
}

const OVERLAY_ICON_FAMILY = 'lumno-remixicon';
const REMIXICON_PATH = 'assets/remixicon/fonts/remixicon.woff2';

function getOverlayFontFaces(getUrl: AssetUrlResolver): OverlayFontFace[] {
  return [
    {
      family: OVERLAY_ICON_FAMILY,
      url: getUrl(REMIXICON_PATH),
      descriptors: { display: 'swap' }
    }
  ];
}

function toCssSource(url: string): string {
  return `url("${String(url).replace(/["\\\n\r\f]/g, '\\$&')}") format("woff2")`;
}

// The face as an @font-face rule, for a <style> on the host document.
function buildOverlayFontFaceCss(getUrl: AssetUrlResolver): string {
  return getOverlayFontFaces(getUrl).map((face) => [
    '@font-face {',
    `  font-family: "${face.family}";`,
    `  src: ${toCssSource(face.url)};`,
    ...(face.descriptors.weight ? [`  font-weight: ${face.descriptors.weight};`] : []),
    `  font-display: ${face.descriptors.display};`,
    '}'
  ].join('\n')).join('\n');
}

export { OVERLAY_ICON_FAMILY, buildOverlayFontFaceCss, getOverlayFontFaces };
export type { AssetUrlResolver, OverlayFontFace };
