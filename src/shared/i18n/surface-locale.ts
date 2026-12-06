// A surface's language: the locale the browser's UI language resolves to,
// and that locale's messages. This is its one owner; the surface reads its
// copy through t() and formatMessage(), and redraws when its store changes.
// Where the messages come from is the surface's: a page fetches its own
// files, an injected app may have to ask the worker.
import type { LocaleMessage } from '../../domain/messages';
import { normalizeLocale } from '../../domain/settings/locale';
import { createStore } from '../state/store';
import type { Store } from '../state/store';

type LocaleMessages = Record<string, LocaleMessage>;

interface SurfaceLocaleState {
  // The locale shown.
  locale: string;
  // Null until the locale's messages load; the browser's own then answer.
  messages: LocaleMessages | null;
}

// The browser's UI language, mapped onto a _locales folder.
function getSystemLocale(): string {
  if (typeof chrome !== 'undefined' && chrome.i18n && chrome.i18n.getUILanguage) {
    return normalizeLocale(chrome.i18n.getUILanguage());
  }
  return normalizeLocale(navigator.language || 'en');
}

class SurfaceLocale {
  readonly store: Store<SurfaceLocaleState>;
  // Settles once the first messages are in.
  ready: Promise<void>;
  private readonly loadMessages: (locale: string) => Promise<LocaleMessages>;

  constructor(loadMessages: (locale: string) => Promise<LocaleMessages>) {
    this.loadMessages = loadMessages;
    const locale = getSystemLocale();
    this.store = createStore<SurfaceLocaleState>({ locale, messages: null });
    const messages = this.loadMessages(locale).catch((): LocaleMessages => ({}));
    this.ready = messages.then((loaded) => {
      this.store.setState({ messages: loaded });
    });
  }

  // The message in the surface's language; the browser's own messages
  // answer what the locale's lack, and until they load.
  readonly t = (key: string, fallback: string): string => {
    const { messages } = this.store.getSnapshot();
    const entry = messages && Object.prototype.hasOwnProperty.call(messages, key) ? messages[key] : undefined;
    if (entry && typeof entry.message === 'string' && entry.message) {
      return entry.message;
    }
    if (typeof chrome !== 'undefined' && chrome.i18n && chrome.i18n.getMessage) {
      const message = chrome.i18n.getMessage(key);
      if (message) {
        return message;
      }
    }
    return fallback || '';
  };

  readonly formatMessage = (key: string, fallback: string, values?: Readonly<Record<string, string | number>>): string => {
    const text = this.t(key, fallback);
    return values
      ? text.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name: string) => (Object.hasOwn(values, name) ? String(values[name]) : match))
      : text;
  };
}

export { SurfaceLocale, getSystemLocale };
export type { LocaleMessages, SurfaceLocaleState };
