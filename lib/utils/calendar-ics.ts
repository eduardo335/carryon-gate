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

function parseIsoDateLocal(value?: string): Date | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const date = new Date(y, m - 1, d, 21, 0, 0);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) {
    return null;
  }
  return date;
}

export function buildReturnReminderIcs(params: {
  airlineNameKo: string;
  modelLabel: string;
  shareUrl: string;
  remainingAfterPackedKg: number;
  returnDate?: string;
  now?: Date;
}): string {
  const base = params.now ? new Date(params.now.getTime()) : new Date();
  const parsedReturn = parseIsoDateLocal(params.returnDate);
  const hasExplicitReturn = parsedReturn !== null;
  // Day before return flight at 21:00 local time; fallback to +3 days honestly labeled
  const start = hasExplicitReturn
    ? new Date(
        parsedReturn.getFullYear(),
        parsedReturn.getMonth(),
        parsedReturn.getDate() - 1,
        21,
        0,
        0,
      )
    : new Date(base.getFullYear(), base.getMonth(), base.getDate() + 3, 21, 0, 0);
  const end = new Date(start.getTime() + 15 * 60 * 1000);
  const dtStamp = base.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const uid = `carryon-gate-${start.getTime()}@carryon-gate.vercel.app`;

  const summary = hasExplicitReturn
    ? `[기내용이라며] 귀국 전날(${params.returnDate} 출국) ${params.airlineNameKo} 수하물 재계산`
    : `[기내용이라며] 3일 후 ${params.airlineNameKo} 수하물 재확인`;
  const desc = [
    `캐리어: ${params.modelLabel}`,
    hasExplicitReturn ? `귀국일: ${params.returnDate}` : '귀국일 미지정 (3일 후 재확인 알림)',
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
