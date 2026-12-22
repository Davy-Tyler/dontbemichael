/**
 * A clock time split for display: the digits, set in mono, and the day period
 * ("AM", "PM", "下午"), set smaller in the UI font (design review 2026-12-16, the
 * closing bar's Tomorrow line). Parts keep the locale's own order, so a locale
 * that puts the period first keeps it first; a 24 hour locale has none. The
 * spaces beside a day period are dropped: the small style spaces it instead.
 */
export interface ClockPart { text: string; period: boolean }

export function clockParts(t: number, lng: string): ClockPart[] {
  const raw = new Intl.DateTimeFormat(lng, { hour: 'numeric', minute: '2-digit' }).formatToParts(new Date(t));
  const out: ClockPart[] = [];
  raw.forEach((p, i) => {
    const nearPeriod = raw[i - 1]?.type === 'dayPeriod' || raw[i + 1]?.type === 'dayPeriod';
    if (p.type === 'literal' && nearPeriod && p.value.trim() === '') return;
    const period = p.type === 'dayPeriod';
    const last = out[out.length - 1];
    if (last && last.period === period) last.text += p.value;
    else out.push({ text: p.value, period });
  });
  return out;
}
