// The bookmark section's header: the heading, the pager and the bookmark
// manager button.
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { RemixIcon } from '../../shared/react/remix-icon';
import { useStore } from '../../shared/react/use-store';
import type { Store } from '../../shared/state/store';

export interface BookmarkPagerButtonModel {
  label: string;
  enabled: boolean;
}

export type BookmarkTooltipPlacement = 'top' | 'bottom';

export interface BookmarkHeaderModel {
  heading: string;
  previous: BookmarkPagerButtonModel;
  next: BookmarkPagerButtonModel;
  managerLabel: string;
  onPage(step: -1 | 1): void;
  onOpenManager(): void;
  showTooltip(target: HTMLElement, label: string, placement: BookmarkTooltipPlacement): void;
  hideTooltip(): void;
}

// The header's model as the section headers set it; null before the first.
export type BookmarkHeaderStore = Store<{ model: BookmarkHeaderModel | null }>;

export interface BookmarkHeaderElements {
  pager: HTMLDivElement;
  previousButton: HTMLButtonElement;
  nextButton: HTMLButtonElement;
  titleWrap: HTMLDivElement;
}

// A header button with the page's own tooltip in place of a native title.
// An unavailable button stays hoverable, marked with aria-disabled.
function HeaderButton({
  browserOnly,
  buttonRef,
  children,
  enabled = true,
  label,
  model,
  onActivate,
  placement
}: {
  browserOnly?: string;
  buttonRef?: RefObject<HTMLButtonElement | null>;
  children: ReactNode;
  enabled?: boolean;
  label: string;
  model: BookmarkHeaderModel | null;
  onActivate(): void;
  placement: BookmarkTooltipPlacement;
}) {
  const fallbackRef = useRef<HTMLButtonElement | null>(null);
  const ownRef = buttonRef || fallbackRef;
  const show = (target: HTMLElement) => {
    if (model && label) model.showTooltip(target, label, placement);
  };
  const hide = () => model?.hideTooltip();
  // A button that turns unavailable while focused gives up focus and its tooltip.
  useLayoutEffect(() => {
    const button = ownRef.current;
    if (!enabled && button && button.ownerDocument.activeElement === button) {
      button.blur();
      model?.hideTooltip();
    }
  }, [enabled, model, ownRef]);
  return (
    <button
      aria-disabled={enabled ? 'false' : 'true'}
      aria-label={label || undefined}
      className="x-nt-bookmarks-pager-btn"
      data-browser-only={browserOnly}
      data-tooltip={label || undefined}
      onBlur={hide}
      onClick={() => {
        if (enabled) onActivate();
      }}
      onFocus={(event) => show(event.currentTarget)}
      onPointerEnter={(event) => show(event.currentTarget)}
      onPointerLeave={hide}
      ref={ownRef}
      tabIndex={enabled ? 0 : -1}
      type="button"
    >
      {children}
    </button>
  );
}

export function BookmarkHeader({
  register,
  store
}: {
  register(elements: BookmarkHeaderElements): void;
  store: BookmarkHeaderStore;
}) {
  const { model } = useStore(store);
  const pagerRef = useRef<HTMLDivElement>(null);
  const previousButtonRef = useRef<HTMLButtonElement>(null);
  const nextButtonRef = useRef<HTMLButtonElement>(null);
  const titleWrapRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (pagerRef.current && previousButtonRef.current && nextButtonRef.current && titleWrapRef.current) {
      register({
        pager: pagerRef.current,
        previousButton: previousButtonRef.current,
        nextButton: nextButtonRef.current,
        titleWrap: titleWrapRef.current
      });
    }
  }, [register]);
  return (
    <>
      <div className="x-nt-bookmarks-title-wrap" ref={titleWrapRef}>
        <div className="x-nt-bookmarks-heading">{model ? model.heading : ''}</div>
      </div>
      <div className="x-nt-bookmarks-pager" ref={pagerRef}>
        <HeaderButton
          buttonRef={previousButtonRef}
          enabled={model ? model.previous.enabled : false}
          label={model ? model.previous.label : ''}
          model={model}
          onActivate={() => model?.onPage(-1)}
          placement="top"
        >
          <RemixIcon name="ri-arrow-left-s-line" size={16} />
        </HeaderButton>
        <HeaderButton
          buttonRef={nextButtonRef}
          enabled={model ? model.next.enabled : false}
          label={model ? model.next.label : ''}
          model={model}
          onActivate={() => model?.onPage(1)}
          placement="top"
        >
          <RemixIcon name="ri-arrow-right-s-line" size={16} />
        </HeaderButton>
        {/* Firefox gives extensions no way to open its bookmarks Library. */}
        <HeaderButton
          browserOnly="chromium"
          label={model ? model.managerLabel : ''}
          model={model}
          onActivate={() => model?.onOpenManager()}
          placement="top"
        >
          <RemixIcon name="ri-bookmark-line" size={16} />
        </HeaderButton>
      </div>
    </>
  );
}
