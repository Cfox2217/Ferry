// Where the page's search results and card themes come from.
import type { PageContext } from '../../app/context';
import type { ShellFeature } from '../shell';
import type { StoresFeature } from '../stores';
import { createSearchCorePart } from './search-core';

interface SourcesFeatureDeps {
  shell: ShellFeature;
  stores: StoresFeature;
}

function createSourcesFeature(ctx: PageContext, deps: SourcesFeatureDeps) {
  const { shell, stores } = deps;
  return createSearchCorePart(ctx, { shell, shortcutStore: stores, navigation: shell });
}

type SourcesFeature = ReturnType<typeof createSourcesFeature>;

export { createSourcesFeature };
export type { SourcesFeature };
