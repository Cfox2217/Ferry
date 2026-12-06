import { createViewHost } from '../dom/view-hosts';
import {
  forwardRef,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type MutableRefObject,
} from 'react';
import { flushSync } from 'react-dom';
import {
  DEFAULT_CLOSE_DELAY_MS,
  DEFAULT_ID_PREFIX,
  MODE_ADD,
  MODE_EDIT,
  getEnterOffset,
  normalizeMode,
  type ShortcutDialogMode,
  type ShortcutRecord
} from './shortcut-dialog-helpers';
import { isNode } from '../../shared/dom-guards';
import { RemixIcon } from '../../shared/react/remix-icon';
import { getPagePortals } from '../app/portals';

type Translate = (key: string, fallback: string) => string;

// The dialog edits bookmarks and folders of the shortcut row only: a name,
// and a URL where the item has one.
export type ShortcutDialogItemType = 'bookmark' | 'folder';

export interface ShortcutDialogPayload {
  title: string;
  url: string;
  mode: ShortcutDialogMode;
  itemType: ShortcutDialogItemType;
  itemId: string;
}

export interface ShortcutDialogOpenOptions {
  mode?: string;
  itemType?: string;
  shortcut?: ShortcutRecord | null;
  sourceElement?: HTMLElement | null;
}

export interface ShortcutDialogCloseOptions {
  force?: boolean;
  restoreFocus?: boolean;
}

export interface ShortcutDialogState {
  mode: ShortcutDialogMode;
  itemType: ShortcutDialogItemType;
  editingId: string;
  open: boolean;
  busy: boolean;
}

export interface ShortcutDialogOptions {
  documentObj?: Document;
  windowObj?: Window & typeof globalThis;
  t?: Translate;
  onSubmit?: (payload: Readonly<ShortcutDialogPayload>) => boolean | Promise<boolean>;
  bindTooltip?: (
    target: HTMLElement,
    getText: () => string,
    options: { placement: string; maxWidth: number }
  ) => unknown;
  hideTooltip?: () => void;
  closeDelayMs?: number;
  idPrefix?: string;
}

export interface ShortcutDialogController {
  readonly element: HTMLDivElement;
  open(options?: ShortcutDialogOpenOptions): boolean;
  close(options?: ShortcutDialogCloseOptions): boolean;
  mount(parentNode: Node, beforeNode?: Node | null): HTMLDivElement;
  submit(): Promise<boolean>;
  setError(message: unknown): void;
  updateLanguage(): void;
  getState(): Readonly<ShortcutDialogState>;
  destroy(): void;
}

interface FormState {
  mode: ShortcutDialogMode;
  itemType: ShortcutDialogItemType;
  editingId: string;
  name: string;
  url: string;
  busy: boolean;
  error: string;
}

interface NormalizedOptions {
  documentObj: Document;
  windowObj: Window & typeof globalThis;
  t: Translate;
  onSubmit: (payload: Readonly<ShortcutDialogPayload>) => boolean | Promise<boolean>;
  bindTooltip: NonNullable<ShortcutDialogOptions['bindTooltip']>;
  hideTooltip: () => void;
  closeDelayMs: number;
  idPrefix: string;
}

interface ShortcutDialogViewHandle {
  submit(): Promise<boolean>;
  setError(message: unknown): void;
  updateLanguage(): void;
  focusName(): void;
  getDialogElement(): HTMLDivElement | null;
  getFocusableElements(): HTMLElement[];
  getSnapshot(): Pick<FormState, 'mode' | 'itemType' | 'editingId' | 'busy'>;
}

interface InertSnapshot {
  element: HTMLElement;
  hadInert: boolean;
}

interface ShortcutDialogViewProps {
  options: NormalizedOptions;
  openOptions?: ShortcutDialogOpenOptions;
  onRequestClose: () => void;
}

const INITIAL_FORM_STATE: FormState = {
  mode: MODE_ADD,
  itemType: 'bookmark',
  editingId: '',
  name: '',
  url: '',
  busy: false,
  error: ''
};

function normalizeItemType(value: unknown): ShortcutDialogItemType {
  return value === 'folder' ? 'folder' : 'bookmark';
}

function createInitialFormState(
  openOptions: ShortcutDialogOpenOptions = {}
): FormState {
  const shortcut = openOptions.mode === MODE_EDIT ? openOptions.shortcut : null;
  const mode = normalizeMode(openOptions.mode, shortcut);
  const itemType = normalizeItemType(openOptions.itemType);
  return {
    ...INITIAL_FORM_STATE,
    mode,
    itemType,
    editingId: String(shortcut?.id || ''),
    name: String(shortcut?.title || ''),
    url: itemType === 'folder' ? '' : String(shortcut?.url || '')
  };
}

function focusElement(element: Element | null | undefined): void {
  if (!(element instanceof HTMLElement)) {
    return;
  }
  try {
    element.focus({ preventScroll: true });
  } catch {
    element.focus();
  }
}

function normalizeError(message: unknown): string {
  return String(message || '').trim();
}

const ShortcutDialogView = forwardRef<ShortcutDialogViewHandle, ShortcutDialogViewProps>(
  function ShortcutDialogView({ options, openOptions, onRequestClose }, forwardedRef) {
    const [formState, setFormState] = useState<FormState>(() => createInitialFormState(openOptions));
    const [, setLanguageRevision] = useState(0);
    const stateRef = useRef<FormState>(formState);
    const destroyedRef = useRef(false);
    const dialogRef = useRef<HTMLDivElement>(null);
    const nameInputRef = useRef<HTMLInputElement>(null);
    const urlInputRef = useRef<HTMLInputElement>(null);
    const urlInfoButtonRef = useRef<HTMLButtonElement>(null);
    const urlInfoDescriptionRef = useRef<HTMLSpanElement>(null);
    const cancelButtonRef = useRef<HTMLButtonElement>(null);
    const doneButtonRef = useRef<HTMLButtonElement>(null);

    function commitState(
      update: FormState | ((current: FormState) => FormState)
    ): void {
      const nextState = typeof update === 'function'
        ? update(stateRef.current)
        : update;
      stateRef.current = nextState;
      setFormState(nextState);
    }

    function setBusy(nextBusy: boolean): void {
      commitState((current) => ({
        ...current,
        busy: nextBusy
      }));
    }

    async function submit(): Promise<boolean> {
      const current = stateRef.current;
      if (current.busy || destroyedRef.current) {
        return false;
      }
      commitState({
        ...current,
        busy: true,
        error: ''
      });
      const payload = Object.freeze<ShortcutDialogPayload>({
        title: current.name,
        url: current.itemType === 'folder' ? '' : current.url,
        mode: current.mode,
        itemType: current.itemType,
        itemId: current.editingId
      });
      try {
        const saved = Boolean(await options.onSubmit(payload));
        if (saved) {
          onRequestClose();
        }
        return saved;
      } catch {
        return false;
      } finally {
        if (!destroyedRef.current) {
          setBusy(false);
        }
      }
    }

    useImperativeHandle(forwardedRef, () => ({
      submit,
      setError(message) {
        const error = normalizeError(message);
        commitState((current) => ({
          ...current,
          error
        }));
      },
      updateLanguage() {
        setLanguageRevision((revision) => revision + 1);
      },
      focusName() {
        const nameInput = nameInputRef.current;
        if (nameInput && !nameInput.disabled) {
          focusElement(nameInput);
          return;
        }
        focusElement(dialogRef.current);
      },
      getDialogElement() {
        return dialogRef.current;
      },
      getFocusableElements() {
        const elements: Array<HTMLElement | null> = [
          nameInputRef.current,
          urlInfoButtonRef.current,
          urlInputRef.current,
          cancelButtonRef.current,
          doneButtonRef.current
        ];
        return elements.filter(
          (element): element is HTMLElement => element instanceof HTMLElement
        );
      },
      getSnapshot() {
        const current = stateRef.current;
        return {
          mode: current.mode,
          itemType: current.itemType,
          editingId: current.editingId,
          busy: current.busy
        };
      }
    }));

    useLayoutEffect(() => {
      const urlInfoButton = urlInfoButtonRef.current;
      if (urlInfoButton) {
        options.bindTooltip(
          urlInfoButton,
          () => urlInfoDescriptionRef.current?.textContent || '',
          {
            placement: 'top',
            maxWidth: 320
          }
        );
      }
    }, [options, formState.itemType]);

    useLayoutEffect(() => () => {
      destroyedRef.current = true;
    }, []);

    function handleSubmit(event: FormEvent<HTMLFormElement>): void {
      event.preventDefault();
      void submit();
    }

    const isEditMode = formState.mode === MODE_EDIT;
    const isFolderItem = formState.itemType === 'folder';
    const disabled = formState.busy;
    const titleId = `${options.idPrefix}_title`;
    const urlInputId = `${options.idPrefix}_url`;
    const urlInfoId = `${options.idPrefix}_url_info`;
    const errorId = `${options.idPrefix}_error`;

    return (
      <div
        ref={dialogRef}
        className="x-nt-shortcut-dialog"
        tabIndex={-1}
      >
        <form
          className="x-nt-shortcut-form"
          data-item-type={formState.itemType}
          aria-busy={disabled ? 'true' : 'false'}
          onSubmit={handleSubmit}
        >
          <h2 id={titleId} className="x-nt-shortcut-dialog-title">
            {isFolderItem
              ? options.t('bookmarks_edit_folder_dialog_title', 'Rename folder')
              : isEditMode
                ? options.t('newtab_shortcuts_edit_dialog_title', 'Edit shortcut')
                : options.t('newtab_shortcuts_dialog_title', 'Add shortcut')}
          </h2>

          <label className="x-nt-shortcut-field">
            <span>{options.t('newtab_shortcuts_name_label', 'Name')}</span>
            <div
              className="_x_extension_shortcut_input_affix_2026_unique_"
              data-has-prefix="false"
            >
              <input
                ref={nameInputRef}
                type="text"
                autoComplete="off"
                maxLength={255}
                className="_x_extension_shortcut_input_2024_unique_"
                placeholder={options.t('bookmarks_name_placeholder', 'Name')}
                value={formState.name}
                disabled={formState.busy}
                onChange={(event) => {
                  const name = event.currentTarget.value;
                  commitState((current) => ({ ...current, name }));
                }}
              />
            </div>
          </label>

          {!isFolderItem ? (
            <div className="x-nt-shortcut-field">
              <div className="x-nt-shortcut-url-label-row">
                <label htmlFor={urlInputId}>
                  {options.t('newtab_shortcuts_url_label', 'URL')}
                </label>
                <button
                  ref={urlInfoButtonRef}
                  type="button"
                  className="_x_extension_info_button_2026_unique_ x-nt-shortcut-url-info"
                  disabled={formState.busy}
                  aria-label={options.t(
                    'newtab_shortcuts_url_info_label',
                    'About supported URLs'
                  )}
                  aria-describedby={urlInfoId}>
                  <RemixIcon name="ri-information-line" />
                </button>
              </div>
              <div
                className="_x_extension_shortcut_input_affix_2026_unique_"
                data-has-prefix="false"
              >
                <input
                  ref={urlInputRef}
                  id={urlInputId}
                  type="text"
                  inputMode="url"
                  autoComplete="url"
                  required
                  className="_x_extension_shortcut_input_2024_unique_"
                  placeholder={options.t(
                    'newtab_shortcuts_url_placeholder',
                    'https://example.com'
                  )}
                  value={formState.url}
                  disabled={formState.busy}
                  aria-describedby={`${urlInfoId} ${errorId}`}
                  aria-invalid={formState.error ? 'true' : 'false'}
                  onChange={(event) => {
                    const url = event.currentTarget.value;
                    commitState((current) => ({ ...current, url, error: '' }));
                  }}
                />
              </div>
              <span
                ref={urlInfoDescriptionRef}
                id={urlInfoId}
                className="x-nt-shortcut-visually-hidden"
              >
                {options.t(
                  'newtab_shortcuts_url_info',
                  'Browser internal pages are also supported, for example:\nchrome://inspect/#devices'
                )}
              </span>
            </div>
          ) : null}

          <div
            id={errorId}
            className="x-nt-shortcut-error"
            data-visible={formState.error ? 'true' : 'false'}
            role="alert"
            aria-live="polite"
          >
            {formState.error}
          </div>

          <div className="x-nt-shortcut-dialog-actions">
            <button
              ref={cancelButtonRef}
              type="button"
              className="x-lumno-action-button x-lumno-action-button--secondary x-nt-shortcut-dialog-button x-nt-shortcut-dialog-button--secondary"
              disabled={formState.busy}
              onClick={onRequestClose}
            >
              {options.t('newtab_shortcuts_cancel', 'Cancel')}
            </button>
            <button
              ref={doneButtonRef}
              type="submit"
              className="x-lumno-action-button x-lumno-action-button--primary x-nt-shortcut-dialog-button x-nt-shortcut-dialog-button--primary"
              disabled={disabled}
            >
              {isEditMode
                ? options.t('newtab_shortcuts_save', 'Save')
                : options.t('newtab_shortcuts_done', 'Done')}
            </button>
          </div>
        </form>
      </div>
    );
  }
);

function normalizeOptions(options: ShortcutDialogOptions, root: typeof globalThis): NormalizedOptions | null {
  const documentObj = options.documentObj || root.document;
  const windowObj = options.windowObj || root.window;
  if (!documentObj || !windowObj || typeof documentObj.createElement !== 'function') {
    return null;
  }
  return {
    documentObj,
    windowObj,
    t: typeof options.t === 'function'
      ? options.t
      : (_key, fallback) => fallback || '',
    onSubmit: typeof options.onSubmit === 'function'
      ? options.onSubmit
      : () => Promise.resolve(false),
    bindTooltip: typeof options.bindTooltip === 'function'
      ? options.bindTooltip
      : () => null,
    hideTooltip: typeof options.hideTooltip === 'function'
      ? options.hideTooltip
      : () => {},
    closeDelayMs: Number.isFinite(Number(options.closeDelayMs))
      ? Math.max(0, Number(options.closeDelayMs))
      : DEFAULT_CLOSE_DELAY_MS,
    idPrefix: String(options.idPrefix || DEFAULT_ID_PREFIX)
  };
}

function setEnterDirection(
  sourceElement: HTMLElement | null | undefined,
  dialog: HTMLDivElement | null,
  options: NormalizedOptions
): void {
  let enterX = 0;
  let originX = 'center';
  if (sourceElement && dialog) {
    const sourceRect = sourceElement.getBoundingClientRect();
    const dialogRect = dialog.getBoundingClientRect();
    const viewportWidth = Math.max(
      0,
      options.windowObj.innerWidth ||
        options.documentObj.documentElement?.clientWidth ||
        0
    );
    const targetX = dialogRect.width
      ? dialogRect.left + dialogRect.width / 2
      : viewportWidth / 2;
    const sourceX = sourceRect.left + sourceRect.width / 2;
    enterX = getEnterOffset(sourceX, targetX);
    if (Math.abs(enterX) < 2) {
      enterX = 0;
    }
    originX = enterX < -2 ? 'left' : enterX > 2 ? 'right' : 'center';
  }
  if (dialog) {
    dialog.style.setProperty(
      '--x-nt-shortcut-dialog-enter-x',
      `${Math.round(enterX)}px`
    );
    dialog.style.transformOrigin = `${originX} center`;
  }
}

export function createShortcutDialog(
  rawOptions: ShortcutDialogOptions = {}
): ShortcutDialogController | null {
  const normalized = normalizeOptions(rawOptions, globalThis);
  if (!normalized) {
    return null;
  }
  const options: NormalizedOptions = normalized;

  const host = createViewHost(options.documentObj, 'div', {
    className: 'x-nt-shortcut-dialog-backdrop',
    attributes: {
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': `${options.idPrefix}_title`,
      'data-open': 'false',
      'data-react-island': 'shortcut-dialog'
    },
    hidden: true
  });

  const viewRef: MutableRefObject<ShortcutDialogViewHandle | null> = {
    current: null
  };
  let previousFocus: HTMLElement | null = null;
  let inertSnapshots: InertSnapshot[] = [];
  let modalActive = false;
  let openFrame = 0;
  let closeTimer = 0;
  let destroyed = false;
  let viewRevision = 0;

  const requestFrame = typeof options.windowObj.requestAnimationFrame === 'function'
    ? options.windowObj.requestAnimationFrame.bind(options.windowObj)
    : (callback: FrameRequestCallback) =>
        options.windowObj.setTimeout(() => callback(Date.now()), 0);
  const cancelFrame = typeof options.windowObj.cancelAnimationFrame === 'function'
    ? options.windowObj.cancelAnimationFrame.bind(options.windowObj)
    : options.windowObj.clearTimeout.bind(options.windowObj);
  const setTimer = options.windowObj.setTimeout.bind(options.windowObj);
  const clearTimer = options.windowObj.clearTimeout.bind(options.windowObj);

  function getView(): ShortcutDialogViewHandle | null {
    return viewRef.current;
  }

  function getState(): Readonly<ShortcutDialogState> {
    const snapshot = getView()?.getSnapshot() || {
      mode: MODE_ADD,
      itemType: 'bookmark' as const,
      editingId: '',
      busy: false
    };
    return Object.freeze({
      ...snapshot,
      open: !host.hidden && host.getAttribute('data-open') === 'true'
    });
  }

  function releaseBackgroundIsolation(): void {
    inertSnapshots.forEach(({ element, hadInert }) => {
      if (!hadInert) {
        element.removeAttribute('inert');
      }
    });
    inertSnapshots = [];
  }

  function isolateBackground(): void {
    releaseBackgroundIsolation();
    const targets: HTMLElement[] = [];
    let modalBranch: HTMLElement | null = host;
    while (modalBranch && modalBranch !== options.documentObj.body) {
      const parentElement: HTMLElement | null = modalBranch.parentElement;
      if (!parentElement) {
        break;
      }
      Array.from(parentElement.children).forEach((sibling) => {
        if (sibling !== modalBranch && sibling instanceof HTMLElement) {
          targets.push(sibling);
        }
      });
      modalBranch = parentElement;
    }
    inertSnapshots = targets.map((element) => ({
      element,
      hadInert: element.hasAttribute('inert')
    }));
    inertSnapshots.forEach(({ element }) => {
      element.setAttribute('inert', '');
    });
  }

  function keepFocusInDialog(): void {
    if (!modalActive) {
      return;
    }
    getView()?.focusName();
  }

  function close(closeOptions: ShortcutDialogCloseOptions = {}): boolean {
    if (destroyed) {
      return false;
    }
    if (getState().busy && closeOptions.force !== true) {
      return false;
    }
    if (openFrame) {
      cancelFrame(openFrame);
      openFrame = 0;
    }
    modalActive = false;
    releaseBackgroundIsolation();
    host.removeAttribute('data-preparing');
    if (closeTimer) {
      clearTimer(closeTimer);
      closeTimer = 0;
    }
    host.setAttribute('data-open', 'false');
    options.hideTooltip();
    flushSync(() => {
      getView()?.setError('');
    });
    if (host.hidden || options.closeDelayMs === 0) {
      host.hidden = true;
    } else {
      closeTimer = setTimer(() => {
        closeTimer = 0;
        if (host.getAttribute('data-open') !== 'true') {
          host.hidden = true;
        }
      }, options.closeDelayMs);
    }
    if (closeOptions.restoreFocus) {
      focusElement(previousFocus);
    }
    previousFocus = null;
    return true;
  }

  function renderView(openOptions?: ShortcutDialogOpenOptions): void {
    getPagePortals().update(host, (
      <ShortcutDialogView
        key={++viewRevision}
        ref={viewRef}
        options={options}
        openOptions={openOptions}
        onRequestClose={() => {
          close({ restoreFocus: true, force: true });
        }}
      />
    ));
  }

  flushSync(() => renderView());

  function open(openOptions: ShortcutDialogOpenOptions = {}): boolean {
    if (destroyed || getState().busy) {
      return false;
    }
    if (!modalActive) {
      previousFocus = openOptions.sourceElement || (
        options.documentObj.activeElement instanceof HTMLElement
          ? options.documentObj.activeElement
          : null
      );
    }
    if (closeTimer) {
      clearTimer(closeTimer);
      closeTimer = 0;
    }
    if (openFrame) {
      cancelFrame(openFrame);
      openFrame = 0;
    }
    flushSync(() => {
      // Each opening owns fresh input state.
      renderView(openOptions);
    });
    host.setAttribute('data-open', 'false');
    host.hidden = false;
    host.setAttribute('data-preparing', 'true');
    modalActive = true;
    isolateBackground();
    keepFocusInDialog();
    const dialog = getView()?.getDialogElement() || null;
    setEnterDirection(openOptions.sourceElement, dialog, options);
    if (dialog) {
      void dialog.offsetWidth;
    }
    openFrame = requestFrame(() => {
      openFrame = 0;
      if (destroyed || host.hidden) {
        return;
      }
      host.removeAttribute('data-preparing');
      const currentDialog = getView()?.getDialogElement();
      if (currentDialog) {
        void currentDialog.offsetWidth;
      }
      host.setAttribute('data-open', 'true');
    });
    return true;
  }

  function mount(parentNode: Node, beforeNode?: Node | null): HTMLDivElement {
    if (!parentNode || typeof parentNode.appendChild !== 'function') {
      return host;
    }
    if (beforeNode && typeof parentNode.insertBefore === 'function') {
      parentNode.insertBefore(host, beforeNode);
    } else {
      parentNode.appendChild(host);
    }
    if (modalActive) {
      isolateBackground();
      keepFocusInDialog();
    }
    return host;
  }

  function submit(): Promise<boolean> {
    return getView()?.submit() || Promise.resolve(false);
  }

  function setError(message: unknown): void {
    flushSync(() => {
      getView()?.setError(message);
    });
  }

  function updateLanguage(): void {
    flushSync(() => {
      getView()?.updateLanguage();
    });
  }

  function handleBackdropPointerDown(event: PointerEvent): void {
    if (event.target === host) {
      close({ restoreFocus: true });
    }
  }

  function handleDocumentFocusIn(event: FocusEvent): void {
    if (!modalActive || host.contains(isNode(event.target) ? event.target : null)) {
      return;
    }
    keepFocusInDialog();
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      close({ restoreFocus: true });
      return;
    }
    if (event.key !== 'Tab') {
      return;
    }
    const activeFocusables = (getView()?.getFocusableElements() || []).filter(
      (element) => !(
        (element instanceof HTMLButtonElement || element instanceof HTMLInputElement) &&
        element.disabled
      ) && !element.hidden && element.tabIndex >= 0
    );
    if (activeFocusables.length === 0) {
      return;
    }
    const first = activeFocusables[0];
    const last = activeFocusables[activeFocusables.length - 1];
    if (event.shiftKey && options.documentObj.activeElement === first) {
      event.preventDefault();
      focusElement(last);
    } else if (!event.shiftKey && options.documentObj.activeElement === last) {
      event.preventDefault();
      focusElement(first);
    } else if (!activeFocusables.some((element) => element === options.documentObj.activeElement)) {
      event.preventDefault();
      focusElement(first);
    }
  }

  function destroy(): void {
    if (destroyed) {
      return;
    }
    close({ force: true });
    destroyed = true;
    host.removeEventListener('pointerdown', handleBackdropPointerDown);
    host.removeEventListener('keydown', handleKeydown);
    options.documentObj.removeEventListener('focusin', handleDocumentFocusIn, true);
    getPagePortals().remove(host);
    host.remove();
  }

  host.addEventListener('pointerdown', handleBackdropPointerDown);
  host.addEventListener('keydown', handleKeydown);
  options.documentObj.addEventListener('focusin', handleDocumentFocusIn, true);

  return Object.freeze({
    element: host,
    open,
    close,
    mount,
    submit,
    setError,
    updateLanguage,
    getState,
    destroy
  });
}
