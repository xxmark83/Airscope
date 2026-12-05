const scheduleCache = new Map();
const scheduleTtl = 5 * 60 * 1000;

function scheduleMovement(movement) {
  return {
    code: movement?.airport?.iata || movement?.airport?.icao || null,
    airport: movement?.airport?.name || null,
    scheduled: movement?.scheduledTime?.local || null,
    revised: movement?.revisedTime?.local || null,
    terminal: movement?.terminal || null,
    gate: movement?.gate || null
  };
}

export async function lookupSchedule(url, env, fetchImpl = fetch) {
  const flight = (url.searchParams.get('flight') || '').replace(/\s/g, '').toUpperCase();
  const date = url.searchParams.get('date') || '';
  if (!/^[A-Z0-9]{2,3}\d{1,4}[A-Z]?$/.test(flight)) {
    return { status: 400, data: { error: 'Zadaj platné číslo letu, napríklad UX9164.' } };
  }
  const timestamp = Date.parse(date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(timestamp) ||
      new Date(timestamp).toISOString().slice(0, 10) !== date) {
    return { status: 400, data: { error: 'Vyber platný dátum odletu.' } };
  }

  const direct = env?.AERODATABOX_API_KEY;
  const rapid = env?.AERODATABOX_RAPIDAPI_KEY;
  if (!direct && !rapid) {
    return { status: 503, data: { error: 'Zdroj letových poriadkov zatiaľ nie je pripojený.', code: 'not_configured' } };
  }

  const key = flight + ':' + date;
  const now = Date.now();
  const cached = scheduleCache.get(key);
  if (cached && now - cached.savedAt < scheduleTtl) return { status: 200, data: cached.data };

  const gateway = direct ? 'api.aerodatabox.com' : 'aerodatabox.p.rapidapi.com';
  const headers = direct ? { 'x-api-key': direct } : { 'x-rapidapi-key': rapid, 'x-rapidapi-host': gateway };
  try {
    const response = await fetchImpl('https://' + gateway + '/flights/number/' + flight + '/' + date +
      '?dateLocalRole=Departure', { headers, signal: AbortSignal.timeout(10000), redirect: 'error' });
    if (response.status === 401 || response.status === 403) {
      return { status: 503, data: { error: 'Zdroj odmietol prístup k letovým poriadkom. Skontroluj API kľúč a plán.' } };
    }
    if (response.status === 429) {
      return { status: 429, data: { error: 'Zdroj dosiahol limit vyhľadávaní. Skús to neskôr.' } };
    }
    if (response.status === 400 || response.status === 422) {
      return { status: 400, data: { error: 'Zdroj nepodporuje tento dátum alebo číslo letu.' } };
    }
    let flights = [];
    if (response.status !== 204 && response.status !== 404) {
      if (!response.ok) throw new Error('Schedule provider unavailable');
      const records = await response.json();
      if (!Array.isArray(records)) throw new Error('Invalid schedule response');
      flights = records.map(record => ({
        number: record.number || flight,
        airline: record.airline?.name || null,
        status: record.status || 'Unknown',
        aircraft: record.aircraft?.model || null,
        registration: record.aircraft?.reg || null,
        departure: scheduleMovement(record.departure),
        arrival: scheduleMovement(record.arrival)
      }));
    }
    const data = { source: 'AeroDataBox', flights };
    if (scheduleCache.size >= 100) scheduleCache.delete(scheduleCache.keys().next().value);
    scheduleCache.set(key, { savedAt: now, data });
    return { status: 200, data };
  } catch {
    return { status: 503, data: { error: 'Letové poriadky sú momentálne nedostupné.' } };
  }
}
