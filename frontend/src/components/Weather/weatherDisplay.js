import { getStoredUser } from '../../services/session';

export const defaultZone = 'Africa/Nairobi';

export function farmForecastTown() {
  const location = getStoredUser()?.location;
  const town = typeof location === 'string' ? location.trim().match(/^(kakuma|lodwar)\b/i)?.[0] : null;
  return town?.toLowerCase() ?? 'kakuma';
}

export function weatherTime(value, timeZone = defaultZone, options = { dateStyle: 'medium', timeStyle: 'short' }) {
  const date = new Date(value);
  return value && Number.isFinite(+date)
    ? new Intl.DateTimeFormat('en-KE', { ...options, timeZone }).format(date)
    : '—';
}

export function forecastDay(date) {
  return weatherTime(date + 'T12:00:00Z', 'UTC', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function withUnit(value, unit) {
  return Number.isFinite(value) ? Math.round(value * 10) / 10 + unit : '—';
}

export function forecastHighlights(daily) {
  let wettestDay;
  let hottestDay;
  let rainfallTotal = 0;
  let completeRainfall = daily.length > 0;
  for (const day of daily) {
    if (Number.isFinite(day.rainfall)) {
      rainfallTotal += day.rainfall;
      if (!wettestDay || day.rainfall > wettestDay.rainfall) wettestDay = day;
    } else completeRainfall = false;
    if (Number.isFinite(day.high) && (!hottestDay || day.high > hottestDay.high)) hottestDay = day;
  }
  return {
    rainfallTotal: completeRainfall ? rainfallTotal : null,
    wettestDay,
    hottestDay,
  };
}

export function activeWeatherAlerts(snapshot) {
  const now = Date.now();
  return (snapshot.providerAlerts || []).filter(({ expiresAt }) => !expiresAt || Date.parse(expiresAt) > now);
}
