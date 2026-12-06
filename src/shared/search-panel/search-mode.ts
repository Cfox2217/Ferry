// The search the input runs: the bookmark scope or the open tabs; and the
// hint the typed text gives without a mode: the scope Tab would switch to.
// This is their one owner; the modes, the keys and the results change them
// through its methods.
import type { LocalSearchScope } from '../../domain/search/types';
import { createStore } from '../state/store';
import type { Store } from '../state/store';

// The local scope the input is narrowed to: a typed trigger's, or one
// picked in the mode menu, which has only its source.
type ActiveLocalScope = Pick<LocalSearchScope, 'sourceType'> & Partial<Pick<LocalSearchScope, 'trigger' | 'key'>>;

// A typed trigger that would narrow search to one local source on Tab.
interface LocalSearchScopeTrigger {
  scope: LocalSearchScope;
  rawInput: string;
}

interface SearchModeState {
  local: ActiveLocalScope | null;
  openTabs: boolean;
  localTrigger: LocalSearchScopeTrigger | null;
}

class SearchMode {
  readonly store: Store<SearchModeState> = createStore<SearchModeState>({
    local: null,
    openTabs: false,
    localTrigger: null
  });

  get local(): ActiveLocalScope | null {
    return this.store.getSnapshot().local;
  }

  get openTabs(): boolean {
    return this.store.getSnapshot().openTabs;
  }

  get localTrigger(): LocalSearchScopeTrigger | null {
    return this.store.getSnapshot().localTrigger;
  }

  enterLocal(scope: ActiveLocalScope): void {
    this.store.setState({ local: scope, localTrigger: null, openTabs: false });
  }

  leaveLocal(): void {
    this.store.setState({ local: null, localTrigger: null });
  }

  enterOpenTabs(): void {
    this.store.setState({ openTabs: true, local: null, localTrigger: null });
  }

  leaveOpenTabs(): void {
    this.store.setState({ openTabs: false });
  }

  // What the typed text offers: the trigger Tab takes.
  setHints(localTrigger: LocalSearchScopeTrigger | null): void {
    this.store.setState({ localTrigger });
  }

  clearHints(): void {
    this.setHints(null);
  }
}

export { SearchMode };
export type { ActiveLocalScope, LocalSearchScopeTrigger, SearchModeState };
