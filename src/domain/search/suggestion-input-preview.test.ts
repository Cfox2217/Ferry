import { describe, expect, it } from 'vitest';
import { createSuggestionInputPreview, getSuggestionEditText } from './suggestion-input-preview';

// The arrow keys no longer write a row's own query into the input: a
// selected row keeps what was typed. Tab still puts a page row's address in
// the input to edit.

const PAGE = { type: 'bookmark', title: 'GitHub', url: 'https://github.com/' };
const BRAVE = { type: 'bookmark', title: 'git - Brave Search', url: 'https://search.brave.com/search?q=git' };

function createInput(value: string) {
  const input = {
    value,
    selection: [0, 0],
    setSelectionRange(start: number, end: number) {
      input.selection = [start, end];
    }
  };
  return input;
}

describe('suggestion input preview', () => {
  it('keeps what was typed while rows are selected', () => {
    const input = createInput('git');
    const preview = createSuggestionInputPreview();
    preview.show(input, PAGE, 'git');
    expect(input.value).toBe('git');
    expect(preview.isActive()).toBe(false);
    preview.show(input, { type: 'newtab', searchQuery: 'git' }, 'git');
    expect(input.value).toBe('git');
    expect(preview.isActive()).toBe(false);
  });

  it('puts a page address in the input to edit, but not an open tab', () => {
    const input = createInput('git');
    const preview = createSuggestionInputPreview();
    expect(preview.editAddress(input, { type: 'openTab', url: 'https://a.test/' })).toBe(false);
    expect(preview.editAddress(input, BRAVE)).toBe(true);
    expect(input.value).toBe('search.brave.com/search?q=git');
  });

  it('edits a page address without https:// and a lone slash, keeping http:// and the port', () => {
    expect(getSuggestionEditText(PAGE)).toBe('github.com');
    expect(getSuggestionEditText(BRAVE)).toBe('search.brave.com/search?q=git');
    expect(getSuggestionEditText({ type: 'bookmark', url: 'http://localhost:3000/docs' })).toBe('http://localhost:3000/docs');
    expect(getSuggestionEditText({ type: 'newtab', url: 'https://search.test/?q=git' })).toBe('');
  });

  it('keeps an edited address in the input; nothing counts as showing while it is edited', () => {
    const input = createInput('git');
    const preview = createSuggestionInputPreview();
    preview.editAddress(input, BRAVE);
    expect(input.value).toBe('search.brave.com/search?q=git');
    expect(preview.isActive()).toBe(false);
    expect(preview.restore(input, 'git')).toBe(false);
    expect(input.value).toBe('search.brave.com/search?q=git');
  });
});
