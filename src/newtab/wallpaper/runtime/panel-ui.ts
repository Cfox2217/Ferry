// What the appearance panel shows besides the settings it edits: whether it
// is open, the wallpaper source tab, an import under way, and the theme
// options' labels while they slide to another scope. The panel draws again
// on each change.
import { createStore } from '../../../shared/state/store';
import type { Store } from '../../../shared/state/store';
import type { ThemeScope, WallpaperSourceTab } from '../../react/wallpaper-panel/panel-model';
import type { AppearanceMode } from './wallpaper-runtime-types';

interface PanelUiState {
  open: boolean;
  tab: WallpaperSourceTab;
  // A file is being imported.
  importing: boolean;
  // While the theme options slide to another scope: the scope the tabs
  // already show, and the labels the options keep until they swap.
  pendingThemeScope: ThemeScope | null;
  heldModeLabels: Record<AppearanceMode, string> | null;
}

class WallpaperPanelUi {
  readonly store: Store<PanelUiState> = createStore<PanelUiState>({
    open: false,
    tab: 'built-in',
    importing: false,
    pendingThemeScope: null,
    heldModeLabels: null
  });

  get state(): PanelUiState {
    return this.store.getSnapshot();
  }

  setOpen(open: boolean): void {
    this.store.setState({ open });
  }

  setTab(tab: WallpaperSourceTab): void {
    this.store.setState({ tab });
  }

  setImporting(importing: boolean): void {
    this.store.setState({ importing });
  }

  holdModeLabels(heldModeLabels: Record<AppearanceMode, string>, pendingThemeScope: ThemeScope): void {
    this.store.setState({ heldModeLabels, pendingThemeScope });
  }

  releaseModeLabels(): void {
    this.store.setState({ heldModeLabels: null, pendingThemeScope: null });
  }
}

export { WallpaperPanelUi };
export type { PanelUiState };
