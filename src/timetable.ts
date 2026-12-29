/**
 * Trains calling at Asola and Remedello, from the timetable Trenord gives to Regione
 * Lombardia (dati.lombardia.it, CC0). It is what is planned: delays are not
 * published there.
 */
export type Departure = {
  /** In milliseconds, like Date. */
  at: number;
  to: string;
  /** 1 towards Parma, -1 towards Brescia. */
  dir: 1 | -1;
  /** Where it leaves from. */
  stop: string;
  trip?: string;
};

const SOURCE = "https://www.dati.lombardia.it/resource/";
const TRIPS = "asyc-aywm",
  STOPS = "j5jz-kvqn",
  STOP_TIMES = "4z9q-hrcb",
  DATES = "ucn3-apr6";
export const ASOLA = "S01847";
const BRESCIA = "S09999";

type Row = Record<string, string>;
export type Query = (table: string, where: string) => Promise<Row[]>;

const ask: Query = async (table, where) => {
  const query = new URLSearchParams({ $where: where, $limit: "5000" });
  const response = await fetch(`${SOURCE}${table}.json?${query}`);
  if (!response.ok) throw new Error(`Timetable: ${response.status}`);
  return response.json();
};
const among = (values: Iterable<string>) =>
  `(${[...values].map((v) => `'${v.replaceAll("'", "''")}'`).join(",")})`;

/** Departures of a day and of the following one, in order. */
export async function loadTimetable(
  day: Date,
  at: string[] = [ASOLA],
  query: Query = ask,
): Promise<Departure[]> {
  const calls = await query(STOP_TIMES, `stop_id in ${among(at)}`);
  if (!calls.length) return [];
  const ids = among(new Set(calls.map((c) => c.trip_id)));
  const days = [0, 1].map(
    (k) => new Date(day.getFullYear(), day.getMonth(), day.getDate() + k),
  );
  const key = (d: Date) =>
    `${d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()}`;
  const [trips, stops] = await Promise.all([
    // Some of the trips are made by bus.
    query(TRIPS, `route_id='R8' and trip_id in ${ids}`),
    query(STOP_TIMES, `trip_id in ${ids}`),
  ]);
  if (!trips.length) return [];
  const last = new Map<string, Row>();
  for (const s of stops)
    if (+s.stop_sequence > +(last.get(s.trip_id)?.stop_sequence ?? -1))
      last.set(s.trip_id, s);
  const [dates, names] = await Promise.all([
    query(
      DATES,
      `exception_type='1' and date in ${among(days.map(key))} and service_id in ${among(trips.map((t) => t.service_id))}`,
    ),
    query(
      STOPS,
      `stop_id in ${among(new Set([...last.values()].map((s) => s.stop_id)))}`,
    ),
  ]);
  const running = new Set(dates.map((d) => `${d.service_id} ${d.date}`));
  const called = new Map(names.map((s) => [s.stop_id, s.stop_name]));
  const departures: Departure[] = [];
  const services = new Map(trips.map((t) => [t.trip_id, t.service_id]));
  for (const call of calls) {
    const service = services.get(call.trip_id);
    if (!service) continue;
    const end = last.get(call.trip_id)?.stop_id ?? "";
    if (end === call.stop_id) continue;
    const [hour, minute] = call.departure_time.slice(11).split(":");
    for (const d of days)
      if (running.has(`${service} ${key(d)}`))
        departures.push({
          at: new Date(d).setHours(+hour, +minute),
          to: called.get(end) ?? "",
          dir: end === BRESCIA ? -1 : 1,
          stop: call.stop_id,
          trip: call.trip_id,
        });
  }
  return departures.sort((a, b) => a.at - b.at);
}
