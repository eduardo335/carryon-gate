import { describe, expect, it } from 'vitest';
import { AIRLINE_MAP } from '@/lib/catalog/airlines';
import { getLuggageByKey } from '@/lib/catalog/luggage-catalog';
import {
  buildRankInversionTable,
  evaluateAllAirlinesForModel,
  evaluateGateTest,
  evaluateLuggage,
  findBestPassingAlternative,
} from '@/lib/engine/gate-sizer';

describe('gate-sizer v2 engine (official rules + integer mm/g)', () => {
  it('passes Korean Air OR rule for sum=115cm with 24cm depth as PASS_WITH_ADVISORY', () => {
    const enwrap = getLuggageByKey('samsonite-enwrap')!;
    const res = evaluateLuggage(enwrap, AIRLINE_MAP['korean-air']);
    expect(res.sumCm).toBe(115);
    expect(res.sizeVerdict).toBe('PASS_WITH_ADVISORY');
    expect(res.overallPass).toBe(true);
  });

  it('evaluates Peach strictly on sum <= 115cm without artificial 50x40x25 penalty', () => {
    const clite = getLuggageByKey('samsonite-c-lite-55-20')!;
    const res = evaluateLuggage(clite, AIRLINE_MAP.peach, { expanded: false });
    expect(res.sumCm).toBe(115);
    expect(res.sizeVerdict).toBe('PASS');
    expect(res.overflowH).toBe(0);
  });

  it('uses integer gram arithmetic so 3.54 + 2.0 + 4.5 = 10.04kg fails 10kg limit', () => {
    const res = evaluateGateTest(
      { hCm: 55, wCm: 35, dCm: 20, weightKg: 3.54, label: '경계값 테스트' },
      AIRLINE_MAP['korean-air'],
      { personalItemKg: 2.0, packedKg: 4.5 },
    );
    expect(res.totalWeightGrams).toBe(10040);
    expect(res.weightVerdict).toBe('OVERWEIGHT');
    expect(res.overallPass).toBe(false);
  });

  it('calculates Briggs & Riley 4.6kg + 2.0kg laptop on Peach 7kg = 0.4kg remaining', () => {
    const briggs = getLuggageByKey('briggs-riley-baseline-essential')!;
    const peach = evaluateLuggage(briggs, AIRLINE_MAP.peach, { personalItemKg: 2.0, packedKg: 0 });
    expect(peach.remainingClothesGrams).toBe(400);
    expect(peach.remainingClothesKg).toBeCloseTo(0.4, 2);
  });

  it('fails Samsonite C-Lite 55/20 EXP when expanded (+3cm -> 118cm) and passes 8/9 unexpanded', () => {
    const clite = getLuggageByKey('samsonite-c-lite-55-20')!;
    const all = evaluateAllAirlinesForModel(clite);
    expect(all.passCount).toBe(8);
    expect(all.failCount).toBe(1); // AirAsia 40 > 36cm

    const expanded = evaluateLuggage(clite, AIRLINE_MAP['korean-air'], { expanded: true });
    expect(expanded.sumCm).toBe(118);
    expect(expanded.sizeVerdict).toBe('FAIL_OVERSIZE');
  });

  it('returns empty rank inversion list when discovery bundle is missing', () => {
    expect(buildRankInversionTable(null, AIRLINE_MAP['korean-air'], 2.0)).toEqual([]);
  });

  it('handles custom kg=0 honestly without falling back to default weight', () => {
    const res = evaluateGateTest(
      { hCm: 55, wCm: 35, dCm: 20, weightKg: 0, label: '직접 입력' },
      AIRLINE_MAP.peach,
      { personalItemKg: 2, packedKg: 4.9 },
    );
    expect(res.totalWeightGrams).toBe(6900);
    expect(res.weightVerdict).toBe('TIGHT');
    expect(res.overallPass).toBe(true);
  });

  it('sets overallPass false when size passes Peach sum rule but weight exceeds 7kg', () => {
    const clite = getLuggageByKey('samsonite-c-lite-55-20')!;
    const res = evaluateLuggage(clite, AIRLINE_MAP.peach, { personalItemKg: 2.0, packedKg: 3.0 });
    expect(res.sizeVerdict).toBe('PASS');
    expect(res.weightVerdict).toBe('OVERWEIGHT');
    expect(res.totalWeightGrams).toBe(7100);
    expect(res.overallPass).toBe(false);
  });

  it('never suggests an overweight alternative when packedKg already pushes every model over limit', () => {
    const alt = findBestPassingAlternative(
      AIRLINE_MAP.peach,
      2.0,
      'samsonite-c-lite-55-20',
      3.0,
    );
    expect(alt).toBeNull();
  });

  it('returns only an overallPass alternative when one exists for the current packedKg', () => {
    const alt = findBestPassingAlternative(
      AIRLINE_MAP.peach,
      2.0,
      'briggs-riley-baseline-essential',
      1.0,
    );
    expect(alt).not.toBeNull();
    const check = evaluateLuggage(alt!, AIRLINE_MAP.peach, { personalItemKg: 2.0, packedKg: 1.0 });
    expect(check.overallPass).toBe(true);
  });
});
