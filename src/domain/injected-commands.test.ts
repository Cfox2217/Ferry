import { describe, expect, it } from 'vitest';
import {
  readOverlayCommand,
  readStartCommand,
} from './injected-commands';

describe('injected commands', () => {
  it('reads a toggle with its untrusted tabs and context', () => {
    expect(readOverlayCommand({ type: 'toggle', tabs: [1], context: { x: 1 }, extra: true }))
      .toEqual({ type: 'toggle', tabs: [1], context: { x: 1 } });
    expect(readOverlayCommand({ type: 'open' })).toBeNull();
  });


  it('reads a start', () => {
    expect(readStartCommand({ type: 'start' })).toEqual({ type: 'start' });
    expect(readStartCommand({ type: 'stop' })).toBeNull();
  });
});
