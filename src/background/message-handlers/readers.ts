// Reading the untyped fields of incoming messages.
import type { OpenDisposition } from '../../domain/messages';

function readDisposition(value: unknown): OpenDisposition | undefined {
  return value === 'currentTab' || value === 'newTab' || value === 'backgroundTab' ? value : undefined;
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export {
  readDisposition,
  readString
};
