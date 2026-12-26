function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toIcsLocalTimestamp(date: Date): string {
  return (
    `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}` +
    `T${pad2(date.getHours())}${pad2(date.getMinutes())}00`
  );
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function buildReturnReminderIcs(params: {
  airlineNameKo: string;
  modelLabel: string;
  shareUrl: string;
  remainingAfterPackedKg: number;
  now?: Date;
}): string {
  const base = params.now ? new Date(params.now.getTime()) : new Date();
  // Default reminder: 3 days later at 21:00 local time (night before return flight)
  const start = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 3, 21, 0, 0);
  const end = new Date(start.getTime() + 15 * 60 * 1000);
  const dtStamp = base.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const uid = `carryon-gate-${start.getTime()}@carryon-gate.vercel.app`;

  const summary = `[기내용이라며] 귀국 전 ${params.airlineNameKo} 수하물 재계산`;
  const desc = [
    `캐리어: ${params.modelLabel}`,
    `현재 여유 중량: ${params.remainingAfterPackedKg >= 0 ? '+' : ''}${params.remainingAfterPackedKg.toFixed(1)}kg`,
    '면세품·기념품 무게를 추가해 아래 링크에서 다시 확인하세요.',
    params.shareUrl,
  ].join('\n');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//carryon-gate//GenRank 2027//KO',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${toIcsLocalTimestamp(start)}`,
    `DTEND:${toIcsLocalTimestamp(end)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(desc)}`,
    `URL:${params.shareUrl}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT0M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(summary)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
