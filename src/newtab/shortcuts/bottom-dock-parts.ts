// The page layout's mounted parts: the layout controller that places the
// search box and the sections, and the motion that slides them together.
// Each is null until the page is put together.
import type { LayoutController } from '../dom/layout';
import type { LayoutMotion } from '../layout-motion';

class BottomDockParts {
  private controller: LayoutController | null = null;
  private motion: LayoutMotion | null = null;

  get layoutController(): LayoutController | null {
    return this.controller;
  }

  get layoutMotion(): LayoutMotion | null {
    return this.motion;
  }

  mount(parts: { layoutController: LayoutController; layoutMotion: LayoutMotion }): void {
    this.controller = parts.layoutController;
    this.motion = parts.layoutMotion;
  }
}

export { BottomDockParts };
