// The wallpapers the user added: uploads kept on this device, the limit
// they share, and whether the uploads have been read from the local store
// yet. The panel draws the library again on each change.
import { createStore } from '../../../shared/state/store';
import type { Store } from '../../../shared/state/store';
import type { WallpaperRecord } from '../../../shared/wallpaper-records';

// A library already past this keeps every wallpaper; only adding stops.
const LOCAL_WALLPAPER_LIMIT = 30;

interface WallpaperLibraryState {
  uploads: WallpaperRecord[];
  // The uploads were read from the local store; until then `uploads` holds
  // only those the page picked up on the way.
  uploadsLoaded: boolean;
}

class WallpaperLibrary {
  readonly store: Store<WallpaperLibraryState> = createStore<WallpaperLibraryState>({
    uploads: [],
    uploadsLoaded: false
  });

  get state(): WallpaperLibraryState {
    return this.store.getSnapshot();
  }

  get limit(): number {
    return LOCAL_WALLPAPER_LIMIT;
  }

  isFull(): boolean {
    return this.state.uploads.length >= LOCAL_WALLPAPER_LIMIT;
  }

  getUpload(id: string): WallpaperRecord | null {
    return this.state.uploads.find((item) => item && item.id === id) || null;
  }

  // The uploads as read from the local store.
  uploadsRead(uploads: WallpaperRecord[]): void {
    this.store.setState({ uploads, uploadsLoaded: true });
  }

  // Another page changed the local store: read the uploads again.
  invalidateUploads(): void {
    this.store.setState({ uploadsLoaded: false });
  }

  setUploads(uploads: WallpaperRecord[]): void {
    this.store.setState({ uploads });
  }
}

export { WallpaperLibrary };
export type { WallpaperLibraryState };
