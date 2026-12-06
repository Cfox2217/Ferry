// Eases the page's blocks into place when a layout pass moves them. Every
// pass reports in through `commit()`, which compares where each block now
// sits with where the last pass left it and plays the difference as a
// translate from the old spot to the new one. Showing or hiding a block,
// or switching a mode that changes its height, then moves the blocks that
// stay instead of letting them jump.
//
// Blocks are measured in document coordinates with their scrolled
// ancestors' offsets added back, so scrolling a container is not a move,
// and without the offset this module is playing, so a pass during a move
// picks up from where the block is drawn.
interface Shift {
  x: number;
  y: number;
}

// A block to follow: the element to measure and move.
interface LayoutMotionTarget {
  key: string;
  element: HTMLElement | null | undefined;
}

interface LayoutMotionOptions {
  documentObj?: Pick<Document, 'body'>;
  windowObj?: Pick<Window, 'innerWidth' | 'innerHeight' | 'scrollX' | 'scrollY' | 'getComputedStyle'>;
  getTargets?(): LayoutMotionTarget[];
  // false lets blocks jump into place.
  canAnimate?(): boolean;
}

interface BlockPosition {
  element: HTMLElement;
  x: number;
  top: number;
}

const LAYOUT_MOTION_DURATION_MS = 340;
const LAYOUT_MOTION_EASING = 'cubic-bezier(0.65, 0, 0.35, 1)';
const MIN_SHIFT_PX = 0.5;

function parseTranslate(value: unknown): Shift {
  if (!value || value === 'none') {
    return { x: 0, y: 0 };
  }
  const parts = String(value).trim().split(/\s+/);
  const x = Number.parseFloat(parts[0]);
  const y = Number.parseFloat(parts[1]);
  return {
    x: Number.isFinite(x) ? x : 0,
    y: Number.isFinite(y) ? y : 0
  };
}

function createLayoutMotion(options?: LayoutMotionOptions) {
  const config = options || {};
  const documentObj = config.documentObj || document;
  const windowObj = config.windowObj || window;
  const getTargets = typeof config.getTargets === 'function' ? config.getTargets : () => [];
  const canAnimate = typeof config.canAnimate === 'function' ? config.canAnimate : () => true;
  const animations = new Map<HTMLElement, Animation>();
  let lastPositions = new Map<string, BlockPosition>();
  let lastViewport: { width: number; height: number } | null = null;

  function getViewport(): { width: number; height: number } {
    return {
      width: Math.max(0, Number(windowObj.innerWidth) || 0),
      height: Math.max(0, Number(windowObj.innerHeight) || 0)
    };
  }

  function getPlayingOffset(element: HTMLElement): Shift {
    if (!animations.has(element) || typeof windowObj.getComputedStyle !== 'function') {
      return { x: 0, y: 0 };
    }
    return parseTranslate(windowObj.getComputedStyle(element).translate);
  }

  function getAncestorScroll(element: HTMLElement): Shift {
    const body = documentObj.body;
    let x = 0;
    let y = 0;
    for (let node = element.parentElement; node && node !== body; node = node.parentElement) {
      x += Number(node.scrollLeft) || 0;
      y += Number(node.scrollTop) || 0;
    }
    return { x, y };
  }

  function measure(): Map<string, BlockPosition> {
    const positions = new Map<string, BlockPosition>();
    const scrollX = Number(windowObj.scrollX) || 0;
    const scrollY = Number(windowObj.scrollY) || 0;
    getTargets().forEach((target) => {
      const element = target && target.element;
      if (!element || !element.isConnected) {
        return;
      }
      const rect = element.getBoundingClientRect();
      if (!rect || !Number.isFinite(rect.left) || !Number.isFinite(rect.top) ||
          (rect.width <= 0 && rect.height <= 0)) {
        return;
      }
      const offset = getPlayingOffset(element);
      const scroll = getAncestorScroll(element);
      // Blocks sit centered across the page, so their center is where they
      // are: a block that only grows or shrinks around it has not moved.
      positions.set(target.key, {
        element,
        x: rect.left + (rect.width / 2) + scrollX + scroll.x - offset.x,
        top: rect.top + scrollY + scroll.y - offset.y
      });
    });
    return positions;
  }

  function play(element: HTMLElement, shift: Shift): void {
    if (typeof element.animate !== 'function') {
      return;
    }
    const offset = getPlayingOffset(element);
    cancel(element);
    const fromX = offset.x + shift.x;
    const fromY = offset.y + shift.y;
    if (Math.abs(fromX) < MIN_SHIFT_PX && Math.abs(fromY) < MIN_SHIFT_PX) {
      return;
    }
    const animation = element.animate(
      [
        { translate: `${fromX}px ${fromY}px` },
        { translate: '0px 0px' }
      ],
      {
        duration: LAYOUT_MOTION_DURATION_MS,
        easing: LAYOUT_MOTION_EASING,
        fill: 'both'
      }
    );
    animations.set(element, animation);
    const release = () => {
      if (animations.get(element) === animation) {
        animations.delete(element);
      }
    };
    animation.oncancel = release;
    animation.onfinish = () => {
      release();
      animation.cancel();
    };
  }

  function cancel(element: HTMLElement): void {
    const animation = animations.get(element);
    if (!animation) {
      return;
    }
    animations.delete(element);
    animation.cancel();
  }

  function cancelAll(): void {
    Array.from(animations.keys()).forEach(cancel);
  }

  // Records where every block now sits and, when the page may animate and
  // the viewport is the one the last pass saw, moves the blocks that
  // shifted from where they were.
  function commit(): void {
    const viewport = getViewport();
    const positions = measure();
    const sameViewport = lastViewport !== null &&
      lastViewport.width === viewport.width &&
      lastViewport.height === viewport.height;
    if (sameViewport && canAnimate()) {
      positions.forEach((position, key) => {
        const previous = lastPositions.get(key);
        if (!previous || previous.element !== position.element) {
          return;
        }
        play(position.element, { x: previous.x - position.x, y: previous.top - position.top });
      });
    } else if (!sameViewport) {
      cancelAll();
    }
    lastPositions = positions;
    lastViewport = viewport;
  }

  return { commit, cancelAll };
}

export {
  LAYOUT_MOTION_DURATION_MS,
  LAYOUT_MOTION_EASING,
  createLayoutMotion,
  parseTranslate
};
type LayoutMotion = ReturnType<typeof createLayoutMotion>;

export type { LayoutMotion, LayoutMotionTarget };
