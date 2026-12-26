import { describe, expect, it } from 'vitest';
import {
  analyzeEightWeekHistory,
  extractCleanExcerpt,
  hasAirlineRuleNotice,
  hasWheelHandleNotice,
} from '@/lib/engine/luggage-analyzer';

describe('luggage-analyzer', () => {
  it('strips markdown table dividers and escaped tildes cleanly', () => {
    const raw = `
| 모델 | 가격 |
| :--- | :--- |
| Travelpro Platinum Elite | 30만원 \\~ 40만원대 추천 |
| Away Carry-On | 가성비 좋은 캐리어 |
`;
    const excerpt = extractCleanExcerpt(raw, ['travelpro platinum elite']);
    expect(excerpt).not.toContain(':---');
    expect(excerpt).not.toContain('\\~');
    expect(excerpt).toContain('Travelpro Platinum Elite');
    expect(excerpt).not.toContain('Away Carry-On');
  });

  it('detects wheel/handle and Korean airline rule notices accurately', () => {
    expect(hasWheelHandleNotice('바퀴 및 손잡이 포함 55×40×20cm 기준')).toBe(true);
    expect(hasWheelHandleNotice('용량 40L 폴리카보네이트 기내용')).toBe(false);
    expect(hasAirlineRuleNotice('대한항공과 제주항공 기내 규정은 10kg')).toBe(true);
    expect(hasAirlineRuleNotice('미국 출장용 추천 모델')).toBe(false);
  });

  it('computes 8-week discovery metrics deterministically', () => {
    const stats = analyzeEightWeekHistory({
      questionSlug: 'carry-suitcases-frequent-flyers-ko',
      questionText: '출장이 잦은 사람에게 좋은 기내용 캐리어는?',
      weeklyHistory: [
        {
          weekStart: '2026-12-20',
          responses: [
            {
              modelId: 'gpt-4o',
              surface: 'ChatGPT',
              status: 'ok',
              weekStart: '2026-12-20',
              responseText: 'Travelpro Platinum Elite는 출장용으로 인기입니다.',
              entities: [
                {
                  id: 'e324b9d8-c106-42ba-af36-b9c8b7ec5eba',
                  name: 'Travelpro Platinum Elite',
                  slug: 'travelpro-platinum-elite',
                },
              ],
              citations: [],
            },
            {
              modelId: 'gemini',
              surface: 'Gemini',
              status: 'ok',
              weekStart: '2026-12-20',
              responseText: '쌤소나이트 C-Lite 55/20은 바퀴 포함 55×40×20cm로 대한항공 통과합니다.',
              entities: [
                {
                  id: '02dd3ed6-6532-4f68-ad7e-9cddf741f7b0',
                  name: '쌤소나이트 C-Lite 55/20',
                  slug: '쌤소나이트-c-lite-55-20',
                },
              ],
              citations: [],
            },
          ],
        },
      ],
    });

    expect(stats.totalOkResponses).toBe(2);
    expect(stats.usOversizeResponseCount).toBe(1);
    expect(stats.usOversizeResponseRate).toBe(50);
    expect(stats.wheelHandleOmissionCount).toBe(1);
    expect(stats.airlineRuleOmissionCount).toBe(1);
    expect(stats.totalMatchedModelMentions).toBe(2);
  });
});
