// The enhanced favicon fetch preference the worker reads.
import { faviconEnhancedFetchEnabled } from '../../domain/settings';
import { workerSettings } from '../worker-context';

function loadFaviconEnhancedFetchEnabled(): Promise<boolean> {
  return workerSettings.ready.then(() => workerSettings.get(faviconEnhancedFetchEnabled));
}

export { loadFaviconEnhancedFetchEnabled };
