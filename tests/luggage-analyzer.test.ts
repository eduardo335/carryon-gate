import { describe, expect, it } from 'vitest';
import {
  classifyEntityMatch,
  extractCleanExcerpt,
  hasAirlineCheckAdvice,
  hasSpecificAirlineNamed,
  hasSpecificAirlineWithLimit,
  hasWheelHandleNotice,
} from '@/lib/engine/luggage-analyzer';

describe('luggage-analyzer v2 (strict SKU + Korean regex)', () => {
  it('strips markdown table dividers and escaped tildes cleanly without cross-row bleed', () => {
    const raw = `
| 모델 | 가격 |
| :--- | :--- |
| Travelpro Platinum Elite 21 | 30만원 \\~ 40만원대 추천 |
| Away Carry-On | 가성비 좋은 캐리어 |
`;
    const excerpt = extractCleanExcerpt(raw, ['travelpro platinum elite 21']);
    expect(excerpt).not.toContain(':---');
    expect(excerpt).not.toContain('\\~');
    expect(excerpt).toContain('Travelpro Platinum Elite 21');
    expect(excerpt).not.toContain('Away Carry-On');
  });

  it('catches all 3 Korean wheel/handle phrasing counterexamples from audit', () => {
    expect(hasWheelHandleNotice('손잡이와 바퀴를 포함해 55cm 이하')).toBe(true);
    expect(hasWheelHandleNotice('바퀴·손잡이를 포함한 외부 치수 기준')).toBe(true);
    expect(hasWheelHandleNotice('바퀴와 핸들을 포함한 외경을 확인하세요')).toBe(true);
    expect(hasWheelHandleNotice('용량 40L 폴리카보네이트 기내용')).toBe(false);
  });

  it('separates airline check advice vs specific airline naming vs airline+limit', () => {
    const bareDim = '이 제품의 크기는 55×40×20cm 입니다.';
    expect(hasAirlineCheckAdvice(bareDim)).toBe(false);
    expect(hasSpecificAirlineNamed(bareDim)).toBe(false);

    const adviceOnly = '다만 해외 리뷰는 미국 항공사 기준이라 국내 항공사 규격은 따로 확인하세요.';
    expect(hasAirlineCheckAdvice(adviceOnly)).toBe(true);
    expect(hasSpecificAirlineNamed(adviceOnly)).toBe(false);
    expect(hasSpecificAirlineWithLimit(adviceOnly)).toBe(false);

    const fullRule = '대한항공 일반석은 합 115cm 및 10kg 이하입니다.';
    expect(hasSpecificAirlineNamed(fullRule)).toBe(true);
    expect(hasSpecificAirlineWithLimit(fullRule)).toBe(true);
  });

  it('rejects false brand/variant matches and separates ambiguous series names', () => {
    expect(
      classifyEntityMatch({ id: 'x', name: 'Béis The Carry-On Roller', slug: 'beis-carry-on' }).status,
    ).toBe('unmatched');

    expect(
      classifyEntityMatch({ id: 'x', name: 'Monos Carry-On Pro Plus', slug: 'monos-pro-plus' }).status,
    ).toBe('ambiguous_sku');

    expect(
      classifyEntityMatch({ id: 'x', name: 'Away The Carry-On with Pocket', slug: 'away-pocket' }).status,
    ).toBe('ambiguous_sku');

    const cabinS = classifyEntityMatch({
      id: 'x',
      name: '리모와 Essential Cabin S',
      slug: 'rimowa-essential-cabin-s',
    });
    expect(cabinS.status).toBe('confirmed');
    if (cabinS.status === 'confirmed') {
      expect(cabinS.spec.key).toBe('rimowa-essential-cabin-s');
      expect(cabinS.spec.dCm).toBe(20);
    }

    expect(
      classifyEntityMatch({
        id: 'e324b9d8-c106-42ba-af36-b9c8b7ec5eba',
        name: 'Travelpro Platinum Elite',
        slug: 'travelpro-platinum-elite',
      }).status,
    ).toBe('ambiguous_sku');

    const tp21 = classifyEntityMatch({
      id: 'x',
      name: 'Travelpro Platinum Elite 21"',
      slug: 'travelpro-platinum-elite-21',
    });
    expect(tp21.status).toBe('confirmed');

    expect(
      classifyEntityMatch({ id: 'x', name: '리드볼트 몬딱', slug: '리드볼트-몬딱' }).status,
    ).toBe('unverified_spec');
  });
});
