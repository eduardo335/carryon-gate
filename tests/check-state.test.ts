import { describe, expect, it } from 'vitest';
import { parseCheckParams, serializeCheckParams } from '@/lib/utils/check-state';

describe('check-state lossless serialization', () => {
  it('round-trips packed=3.0kg without clamping to 1.9kg', () => {
    const qs = serializeCheckParams({
      airline: 'peach',
      mode: 'catalog',
      model: 'samsonite-c-lite-55-20',
      expanded: true,
      h: 55,
      w: 40,
      d: 20,
      kg: 2.1,
      personal: 2.0,
      packed: 3.0,
    });
    const parsed = parseCheckParams(Object.fromEntries(qs.entries()));
    expect(parsed.state.packed).toBe(3);
    expect(parsed.state.personal).toBe(2);
    expect(parsed.state.expanded).toBe(true);
    expect(parsed.state.airline).toBe('peach');
  });

  it('preserves explicit 0kg personal and 0kg packed', () => {
    const qs = serializeCheckParams({
      airline: 'korean-air',
      mode: 'catalog',
      model: 'samsonite-c-lite-55-20',
      expanded: false,
      h: 55,
      w: 40,
      d: 20,
      kg: 2.1,
      personal: 0,
      packed: 0,
    });
    const parsed = parseCheckParams(Object.fromEntries(qs.entries()));
    expect(parsed.state.personal).toBe(0);
    expect(parsed.state.packed).toBe(0);
  });

  it('round-trips custom suitcase dimensions and weight', () => {
    const qs = serializeCheckParams({
      airline: 'korean-air',
      mode: 'custom',
      model: 'samsonite-c-lite-55-20',
      expanded: false,
      h: 55,
      w: 35,
      d: 20,
      kg: 3.54,
      personal: 2,
      packed: 4.5,
    });
    const parsed = parseCheckParams(Object.fromEntries(qs.entries()));
    expect(parsed.state.mode).toBe('custom');
    expect(parsed.state.kg).toBe(3.54);
    expect(parsed.state.packed).toBe(4.5);
  });
});
