// The empty state.
import { useLayoutEffect, useRef } from 'react';
import type { NormalizedOptions } from './types';
import { surfaceClass } from './surface-options';
import {
  followEmptyStateArtIn,
  type EmptyStateArtName
} from '../../../ui/empty-state-art';
import { EmptyStateArt } from '../../empty-state-art';

const EMPTY_ART_SIZE = 120;

export function EmptyState({
  options,
  message,
  art
}: {
  options: NormalizedOptions;
  message: string;
  art?: EmptyStateArtName;
}) {
  // Kept while the list stays empty, so typing on does not redraw (and
  // replay) the illustration; its theme follows the panel it sits on.
  const artName = art || 'noResults';
  const artRef = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    return followEmptyStateArtIn(artRef.current);
  }, [artName]);
  return (
    <div
      className={surfaceClass(options, 'x-nt-empty-state')}
      data-theme={
        options.surface === 'overlay'
          ? options.container
              .closest('[data-theme]')
              ?.getAttribute('data-theme') || undefined
          : undefined
      }
    >
      <span
        ref={artRef}
        className={surfaceClass(
          options,
          'x-nt-empty-state__art'
        )}
      >
        <EmptyStateArt name={artName} size={EMPTY_ART_SIZE} />
      </span>
      <span
        className={surfaceClass(
          options,
          'x-nt-empty-state__text'
        )}
      >
        {options.sanitizeDisplayText(message)}
      </span>
    </div>
  );
}

