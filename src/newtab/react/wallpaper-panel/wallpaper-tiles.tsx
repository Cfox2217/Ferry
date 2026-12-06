// Wallpaper and favicon tiles: built-in and custom wallpapers.
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent } from 'react';
import type {
  TileState,
  FaviconItem,
  WallpaperPanelActions
} from './panel-model';
import { RemixIcon } from '../../../shared/react/remix-icon';
import { SvgTree } from '../../../shared/react/svg-tree';
import { isWallpaperDeleteTarget } from '../../dom/event-targets';

export function WallpaperTile({
  onPrime,
  onSelect,
  tile
}: {
  onPrime?(): void;
  onSelect(): void;
  tile: TileState;
}) {
  return (
    <button
      aria-label={tile.label || undefined}
      aria-pressed={tile.selected ? 'true' : 'false'}
      className="x-nt-wallpaper-tile"
      data-selected={tile.selected ? 'true' : 'false'}
      data-wallpaper-id={tile.id}
      data-wallpaper-path={tile.path}
      onClick={onSelect}
      onFocus={onPrime}
      onPointerDown={onPrime}
      onPointerEnter={onPrime}
      type="button"
    >
      <span className="x-nt-wallpaper-thumb">
        <img
          alt=""
          decoding="async"
          draggable={false}
          loading="lazy"
          src={tile.thumbnailUrl}
        />
      </span>
      <span
        className="x-nt-wallpaper-check"
      >
        <RemixIcon name="ri-check-line" size={16} />
      </span>
    </button>
  );
}

export function FaviconTile({
  item,
  label,
  onSelect,
  selected
}: {
  item: FaviconItem;
  label: string;
  onSelect(): void;
  selected: boolean;
}) {
  return (
    <button
      aria-label={label || undefined}
      aria-pressed={selected ? 'true' : 'false'}
      className="x-nt-wallpaper-tile x-nt-favicon-option"
      data-newtab-favicon-id={item.id}
      data-selected={selected ? 'true' : 'false'}
      onClick={onSelect}
      type="button"
    >
      <span className="x-nt-wallpaper-thumb x-nt-favicon-thumb">
        {item.inlineSvg ? (
          <span
            aria-hidden="true"
            className="x-nt-favicon-image x-nt-favicon-svg-preview"
          >
            <SvgTree node={item.inlineSvg} />
          </span>
        ) : (
          <img
            alt=""
            className="x-nt-favicon-image"
            draggable={false}
            src={item.previewUrl}
          />
        )}
      </span>
      <span
        className="x-nt-wallpaper-check"
      >
        <RemixIcon name="ri-check-line" size={16} />
      </span>
    </button>
  );
}

export const activateOnKey = (activate: () => void) => (event: ReactKeyboardEvent<HTMLElement>) => {
  if (event.key !== 'Enter' && event.key !== ' ') {
    return;
  }
  event.preventDefault();
  activate();
};

const isFromDeleteButton = (event: { target: EventTarget | null }) => isWallpaperDeleteTarget(event.target);

export function CustomWallpaperTile({
  actions,
  deleteLabel,
  tile
}: {
  actions: WallpaperPanelActions;
  deleteLabel: string;
  tile: TileState;
}) {
  const select = () => actions.selectWallpaper(tile.id);
  return (
    <div
      aria-label={tile.label || undefined}
      aria-pressed={tile.selected ? 'true' : 'false'}
      className="x-nt-wallpaper-tile x-nt-wallpaper-custom-tile"
      data-custom-wallpaper="true"
      data-selected={tile.selected ? 'true' : 'false'}
      data-wallpaper-id={tile.id}
      onClick={(event) => {
        if (!isFromDeleteButton(event)) select();
      }}
      onFocus={() => actions.primeWallpaper(tile.id)}
      onKeyDown={(event) => {
        if (!isFromDeleteButton(event)) activateOnKey(select)(event);
      }}
      onPointerDown={() => actions.primeWallpaper(tile.id)}
      onPointerEnter={() => actions.primeWallpaper(tile.id)}
      role="button"
      tabIndex={0}
    >
      <span className="x-nt-wallpaper-thumb">
        <img
          alt=""
          className="x-nt-wallpaper-custom-image"
          decoding="async"
          draggable={false}
          loading="lazy"
          src={tile.thumbnailUrl}
        />
      </span>
      <span
        className="x-nt-wallpaper-check"
      >
        <RemixIcon name="ri-check-line" size={16} />
      </span>
      <button
        aria-label={deleteLabel || undefined}
        className="x-nt-wallpaper-delete-button"
        onClick={(event: ReactMouseEvent<HTMLButtonElement>) => {
          event.preventDefault();
          event.stopPropagation();
          actions.deleteWallpaper(tile.id);
        }}
        type="button"
      >
        <RemixIcon name="ri-close-line" />
      </button>
    </div>
  );
}
