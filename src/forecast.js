const dayKey = (date, zone) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
const valid = (n) => typeof n === 'number' && Number.isFinite(n)
export function forecastDays(list, now, zone) {
  const first = dayKey(now, zone)
  const days = new Map()
  for (const item of list) {
    const date = String(item?.datetime || '').slice(0, 10)
    if (
      !Number.isFinite(Date.parse(date)) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      date < first ||
      Date.parse(date) - Date.parse(first) >= 864000000 ||
      !valid(item.temperature) ||
      days.has(date)
    )
      continue
    days.set(date, { ...item, date })
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date))
}
export function meteoDays(daily) {
  return (daily?.time || []).map((datetime, i) => {
    const code = daily.weather_code?.[i]
    const condition =
      code === 0
        ? 'sunny'
        : code <= 2
          ? 'partlycloudy'
          : code === 3
            ? 'cloudy'
            : code <= 48
              ? 'fog'
              : code >= 95
                ? 'lightning-rainy'
                : (code >= 71 && code <= 77) || code === 85 || code === 86
                  ? 'snowy'
                  : code >= 51
                    ? 'rainy'
                    : undefined
    return {
      datetime,
      condition,
      temperature: daily.temperature_2m_max?.[i],
      templow: daily.temperature_2m_min?.[i],
      precipitation_probability: daily.precipitation_probability_max?.[i],
    }
  })
}
async function load(hass, C, S) {
  const zone = hass.config.time_zone,
    now = new Date()
  const ids = [
    ...new Set([C.weather, ...Object.keys(hass.states).filter((k) => k.startsWith('weather.'))]),
  ]
  let entries = []
  for (const id of ids) {
    const entity = hass.states[id]
    if (!entity || ['unavailable', 'unknown'].includes(entity.state)) continue
    try {
      const data = await hass.callWS({
        type: 'call_service',
        domain: 'weather',
        service: 'get_forecasts',
        target: { entity_id: id },
        service_data: { type: 'daily' },
        return_response: true,
      })
      const rows = data.response?.[id]?.forecast || []
      const convert = (n) =>
        valid(n) && entity.attributes.temperature_unit === '°F' ? ((n - 32) * 5) / 9 : n
      entries = forecastDays(
        [
          ...entries,
          ...rows.map((r) => ({
            ...r,
            temperature: convert(r.temperature),
            templow: convert(r.templow),
          })),
        ],
        now,
        zone,
      )
      if (entries.length === 10) break
    } catch {}
  }
  S.extended = false
  const { latitude, longitude } = hass.config
  if (entries.length < 10 && C.extendForecast && valid(latitude) && valid(longitude)) {
    try {
      const query = new URLSearchParams({
        latitude: latitude.toFixed(2),
        longitude: longitude.toFixed(2),
        timezone: zone || 'auto',
        forecast_days: '10',
        daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      })
      const response = await fetch('https://api.open-meteo.com/v1/forecast?' + query, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(6000),
      })
      if (response.ok) {
        const merged = forecastDays(
          [...entries, ...meteoDays((await response.json()).daily)],
          now,
          zone,
        )
        S.extended = merged.length > entries.length
        entries = merged
      }
    } catch {}
  }
  return entries
}
export async function fetchForecast(host) {
  const { C, S } = host.m
  if (S.forecastLoading || Date.now() - S.forecastTime < 900000) return
  S.forecastLoading = true
  try {
    S.forecast = S.demo
      ? Array.from({ length: 10 }, (_, i) => ({
          date: dayKey(Date.now() + i * 86400000, 'UTC'),
          temperature: 6 + (i % 4),
          templow: (i % 5) - 3,
          condition: ['sunny', 'rainy', 'cloudy'][i % 3],
          precipitation_probability: i * 8,
        }))
      : await load(host.hass, C, S)
    if (S.forecast.length) S.forecastTime = Date.now()
  } catch {
    S.forecast = []
  } finally {
    S.forecastLoading = false
    host.queue()
  }
}
const conditions = {
  sunny: 'Sonnig',
  partlycloudy: 'Heiter',
  cloudy: 'Bewölkt',
  rainy: 'Regen',
  pouring: 'Starkregen',
  snowy: 'Schnee',
  fog: 'Nebel',
  lightning: 'Gewitter',
  'lightning-rainy': 'Gewitter',
  windy: 'Windig',
  'snowy-rainy': 'Schneeregen',
  hail: 'Hagel',
  'clear-night': 'Klar',
  'windy-variant': 'Windig',
  exceptional: 'Unwetter',
}
export function forecastView({ S, fmt }) {
  if (S.forecastLoading) return '<p>Vorhersage wird geladen …</p>'
  const days = S.forecast || []
  if (!days.length) return '<p>Keine Tagesvorhersage verfügbar</p>'
  const values = days.flatMap((d) => [d.templow, d.temperature]).filter(valid)
  const min = Math.min(...values),
    range = Math.max(1, Math.max(...values) - min)
  return (
    '<section class="forecast"><h3>' +
    days.length +
    ' Tage · Tief / Hoch</h3>' +
    days
      .map((d) => {
        const label = new Date(d.date + 'T12:00Z').toLocaleDateString('de-DE', {
          timeZone: 'UTC',
          weekday: 'short',
          day: '2-digit',
          month: '2-digit',
        })
        const low = valid(d.templow) ? d.templow : d.temperature
        const rain = valid(d.precipitation_probability)
          ? ' · ' + Math.round(d.precipitation_probability) + ' %'
          : ''
        return `<div><span>${label}<small>${conditions[d.condition] || '–'}${rain}</small></span><span>${valid(d.templow) ? fmt(low) + '°' : '–'}</span><i><em style="left:${((low - min) * 100) / range}%;width:${(Math.max(0, d.temperature - low) * 100) / range}%"></em></i><b>${fmt(d.temperature)}°</b></div>`
      })
      .join('') +
    (S.extended ? '<small>Ergänzt durch Open-Meteo</small>' : '') +
    '</section>'
  )
}
