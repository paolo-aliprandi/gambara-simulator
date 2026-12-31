/** Gregorian Easter Sunday as [month, day], months from 1. */
export function easter(year: number): [number, number] {
  const a = year % 19,
    b = Math.floor(year / 100),
    c = year % 100;
  const d = Math.floor(b / 4),
    e = b % 4,
    g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4),
    k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 19 * l) / 433);
  const month = Math.floor((h + l - 7 * m + 90) / 25);
  return [month, (h + l - 7 * m + 33 * month + 19) % 32];
}

const FEASTS: Record<string, string> = {
  "1-1": "Capodanno",
  "1-6": "Epifania",
  "4-25": "Festa della Liberazione",
  "5-1": "Festa dei Lavoratori",
  "6-2": "Festa della Repubblica",
  "8-15": "Ferragosto",
  "11-1": "Ognissanti",
  "12-8": "Immacolata",
  "12-25": "Natale",
  "12-26": "Santo Stefano",
};
/** Name of the public holiday in Italy, if the day is one. */
export function feast(date: Date): string | null {
  const year = date.getFullYear();
  const [month, day] = easter(year);
  const is = (d: Date) =>
    d.getMonth() === date.getMonth() && d.getDate() === date.getDate();
  if (is(new Date(year, month - 1, day))) return "Pasqua";
  if (is(new Date(year, month - 1, day + 1))) return "Pasquetta";
  const key = `${date.getMonth() + 1}-${date.getDate()}`;
  // Saint Francis is a holiday again from 2026.
  if (key === "10-4" && year >= 2026) return "San Francesco";
  return FEASTS[key] ?? null;
}

/** Saturday in Gambara. */
export const isMarketDay = (date: Date) => date.getDay() === 6;
/** Thursday in Ghedi. */
export const isGhediMarketDay = (date: Date) => date.getDay() === 4;

const MASSES = [9 * 60 + 30, 11 * 60, 18 * 60 + 30];
/** On Sundays and holidays people gather for an hour from each mass. */
export function isMassTime(date: Date): boolean {
  if (date.getDay() !== 0 && !feast(date)) return false;
  const minute = date.getHours() * 60 + date.getMinutes();
  return MASSES.some((start) => minute >= start && minute < start + 60);
}

/**
 * Local date and time, or the moment asked for in the address, for example
 * `?data=2026-12-25T09:45`, from which the clock keeps running.
 */
export function gameClock(search: string): () => Date {
  const asked = new URLSearchParams(search).get("data");
  // A bare date would be read as midnight in London.
  const from = asked
    ? new Date(asked.includes("T") ? asked : `${asked}T10:00`).getTime()
    : NaN;
  const shift = Number.isNaN(from) ? 0 : from - Date.now();
  return () => new Date(Date.now() + shift);
}
