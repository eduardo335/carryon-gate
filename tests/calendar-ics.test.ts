import { describe, expect, it } from 'vitest';
import { buildReturnReminderIcs } from '@/lib/utils/calendar-ics';

describe('calendar-ics return reminder', () => {
  it('generates a valid RFC 5545 VCALENDAR with embedded share URL', () => {
    const ics = buildReturnReminderIcs({
      airlineNameKo: '피치항공',
      modelLabel: '쌤소나이트 C-Lite 55/20 EXP',
      shareUrl: 'https://carryon-gate.vercel.app/?airline=peach&model=samsonite-c-lite-55-20&personal=2&packed=1.1',
      remainingAfterPackedKg: 1.8,
      now: new Date('2026-12-26T10:00:00+09:00'),
    });
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics).toContain('피치항공');
    expect(ics).toContain('https://carryon-gate.vercel.app/?airline=peach');
    expect(ics).toContain('END:VCALENDAR');
    expect(ics).toContain('3일 후');
  });

  it('schedules reminder on the evening before an explicit returnDate (YYYY-MM-DD)', () => {
    const ics = buildReturnReminderIcs({
      airlineNameKo: '대한항공',
      modelLabel: '리모와 에센셜 캐빈',
      shareUrl: 'https://carryon-gate.vercel.app/',
      remainingAfterPackedKg: 2.4,
      returnDate: '2027-01-10',
      now: new Date('2026-12-27T10:00:00+09:00'),
    });
    expect(ics).toContain('DTSTART:20270109T210000');
    expect(ics).toContain('귀국 전날(2027-01-10 출국)');
  });
});
