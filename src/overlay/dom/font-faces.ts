// The overlay's icon face on the host document (see overlay-icon-font.ts).
// The icon class rules load inside the overlay's shadow root (remixicon.css,
// re-pointed at the scoped face by suggestions-view.css).
import { buildOverlayFontFaceCss } from '../../shared/overlay-icon-font';
import { getRuntimeUrl } from '../runtime';

const FONT_FACES_STYLE_ID = '_x_extension_overlay_font_faces_2026_unique_';

// Adds the face once; false when the page already has it.
function installOverlayFontFaces(doc: Document): boolean {
  const host = doc.head || doc.documentElement;
  if (!host || doc.getElementById(FONT_FACES_STYLE_ID)) {
    return false;
  }
  const style = doc.createElement('style');
  style.id = FONT_FACES_STYLE_ID;
  style.textContent = buildOverlayFontFaceCss(
    (assetPath) => getRuntimeUrl(chrome, assetPath)
  );
  host.appendChild(style);
  return true;
}

export { installOverlayFontFaces };
