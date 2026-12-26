import { describe, expect, it } from 'vitest';
import { AIRLINE_MAP } from '@/lib/catalog/airlines';
import { getLuggageByKey } from '@/lib/catalog/luggage-catalog';
import {
  buildRankInversionTable,
  evaluateAllAirlinesForModel,
  evaluateLuggage,
} from '@/lib/engine/gate-sizer';

describe('gate-sizer engine', () => {
  it('flags US 21" Travelpro Platinum Elite as FAIL_OVERSIZE on Korean Air', () => {
    const travelpro = getLuggageByKey('travelpro-platinum-elite')!;
    const res = evaluateLuggage(travelpro, AIRLINE_MAP['korean-air']);
    expect(res.sizeVerdict).toBe('FAIL_OVERSIZE');
    expect(res.overflowH).toBeCloseTo(4.6, 1);
    expect(res.overflowD).toBeCloseTo(2.8, 1);
    expect(res.overflowSum).toBeCloseTo(4.2, 1);
  });

  it('flags sum=115cm depth=24cm Leadvolt Monttak as WARN_SIDE_ONLY on Korean Air', () => {
    const monttak = getLuggageByKey('leadvolt-monttak')!;
    const res = evaluateLuggage(monttak, AIRLINE_MAP['korean-air']);
    expect(res.sumCm).toBe(115);
    expect(res.overflowSum).toBe(0);
    expect(res.overflowD).toBe(4);
    expect(res.sizeVerdict).toBe('WARN_SIDE_ONLY');
  });

  it('passes Samsonite C-Lite 55/20 unexpanded and fails when expanded (+3cm)', () => {
    const clite = getLuggageByKey('samsonite-c-lite-55-20')!;
    const normal = evaluateLuggage(clite, AIRLINE_MAP['korean-air'], { expanded: false });
    const expanded = evaluateLuggage(clite, AIRLINE_MAP['korean-air'], { expanded: true });

    expect(normal.sizeVerdict).toBe('PASS');
    expect(normal.sumCm).toBe(115);
    expect(expanded.effectiveD).toBe(23);
    expect(expanded.sumCm).toBe(118);
    expect(expanded.sizeVerdict).toBe('FAIL_OVERSIZE');
  });

  it('subtracts empty weight + laptop backpack on Peach 7kg combined vs Asiana 10kg separate', () => {
    const briggs = getLuggageByKey('briggs-riley-baseline')!;
    const peach = evaluateLuggage(briggs, AIRLINE_MAP.peach, { personalItemKg: 2.0, packedKg: 1.1 });
    const asiana = evaluateLuggage(briggs, AIRLINE_MAP.asiana, { personalItemKg: 2.0, packedKg: 1.1 });

    expect(peach.personalItemCountedKg).toBe(2.0);
    expect(peach.remainingClothesKg).toBeCloseTo(0.6, 1);
    expect(peach.weightVerdict).toBe('OVERWEIGHT');

    expect(asiana.personalItemCountedKg).toBe(0);
    expect(asiana.remainingClothesKg).toBeCloseTo(5.6, 1);
    expect(asiana.weightVerdict).toBe('PASS');
  });

  it('ranks C-Lite 55/20 ahead of US oversize models in rank inversion board', () => {
    const allC = evaluateAllAirlinesForModel(getLuggageByKey('samsonite-c-lite-55-20')!);
    expect(allC.passCount).toBe(8);
    expect(allC.warnCount).toBe(1); // Peach: sum 115 OK, guideline 50cm height
    expect(allC.failCount).toBe(1); // AirAsia: 40cm > 36cm

    const rowsKe = buildRankInversionTable(null, AIRLINE_MAP['korean-air'], 2.0);
    expect(rowsKe[0].spec.key).toBe('samsonite-c-lite-55-20');

    const rowsPeach = buildRankInversionTable(null, AIRLINE_MAP.peach, 2.0);
    expect(rowsPeach[0].spec.key).toBe('leadvolt-odit-flap');
    expect(rowsPeach[0].test.sizeVerdict).toBe('PASS');
  });
});
