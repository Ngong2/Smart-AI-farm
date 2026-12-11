const axios = require('axios');

const hourMs = 60 * 60 * 1000;
const freshFor = 5 * 60 * 1000;
const savedFor = 3 * hourMs;
const snapshots = new Map();
const pending = new Map();

const locations = {
  kakuma: { name: 'Kakuma', lat: 3.7348, lng: 34.8666 },
  lodwar: { name: 'Lodwar', lat: 3.1191, lng: 35.5973 }
};

const flagEnabled = (value) => /^(yes|true|1)$/i.test(value?.trim() || '');
const officialAlertsEnabled = () => flagEnabled(process.env.WEATHER_ALERTS_ENABLED ?? 'yes');
const toIso = (value) => {
  const time = Number.isFinite(value) ? value * 1000 : Date.parse(value);
  return Number.isFinite(time) && Math.abs(time) <= 8.64e15 ? new Date(time).toISOString() : undefined;
};

const localDate = (time, timeZone) =>
  new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone }).format(time);

function getTimeZone(value) {
  try {
    if (value) return new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions().timeZone;
  } catch {
    // Use the workspace time zone if the provider zone is invalid.
  }
  return 'Africa/Nairobi';
}

function normalizeAlerts(alerts) {
  return (Array.isArray(alerts) ? alerts : [])
    .filter((alert) => alert?.headline || alert?.event)
    .map((alert) => ({
      headline: alert.headline || alert.event,
      severity: alert.severity,
      areas: alert.areas,
      date: toIso(alert.effective),
      expiresAt: toIso(alert.expires),
      message: alert.desc?.trim(),
      instructions: alert.instruction?.trim()
    }));
}

const activeAlerts = (alerts, now) =>
  alerts.filter(({ expiresAt }) => !expiresAt || Date.parse(expiresAt) > now);

function normalizeSnapshot(data, settings) {
  const { current, forecast, location, alerts } = data;
  const currentWeather = {
    temperature: current?.temp_c,
    feelsLike: current?.feelslike_c,
    humidity: current?.humidity,
    windSpeed: Number.isFinite(current?.wind_kph) ? current.wind_kph / 3.6 : undefined,
    description: current?.condition?.text || 'Current conditions',
    airQualityIndex: settings.aqi ? current?.air_quality?.['us-epa-index'] : undefined
  };
  const days = Array.isArray(forecast?.forecastday) ? forecast.forecastday : [];
  const daily = days.filter(({ date }) => /^\d{4}-\d{2}-\d{2}$/.test(date)).map(({ date, day }) => ({
    date,
    high: day?.maxtemp_c,
    low: day?.mintemp_c,
    rainfall: day?.totalprecip_mm,
    rainChance: day?.daily_chance_of_rain,
    description: day?.condition?.text
  })).sort((first, second) => first.date.localeCompare(second.date));
  const hours = days.flatMap(({ hour }) => Array.isArray(hour) ? hour : []).map((hour) => ({
    date: toIso(hour.time_epoch),
    temperature: hour.temp_c,
    humidity: hour.humidity,
    windSpeed: Number.isFinite(hour.wind_kph) ? hour.wind_kph / 3.6 : undefined,
    rainfall: hour.precip_mm,
    rainChance: hour.chance_of_rain
  })).filter(({ date, temperature, humidity, windSpeed, rainfall }) =>
    date && [temperature, humidity, windSpeed, rainfall].every(Number.isFinite)
  ).sort((first, second) => first.date.localeCompare(second.date));

  if (!daily.length || !hours.length ||
      ![currentWeather.temperature, currentWeather.humidity, currentWeather.windSpeed].every(Number.isFinite)) {
    throw new Error('WeatherAPI returned an incomplete forecast');
  }

  return {
    source: 'weatherapi',
    currentWeather,
    observedAt: toIso(current.last_updated_epoch),
    fetchedAt: new Date().toISOString(),
    timeZone: getTimeZone(location?.tz_id),
    forecast: hours,
    daily,
    alertsEnabled: settings.alerts,
    providerAlerts: settings.alerts ? normalizeAlerts(alerts?.alert) : []
  };
}

function getCoveredForecast(snapshot, now = Date.now()) {
  if (!snapshot || !(now - new Date(snapshot.fetchedAt).getTime() < savedFor)) return null;
  const forecast = snapshot.forecast.filter(({ date }) => Date.parse(date) + hourMs > now);
  if (!forecast.length) return null;
  const today = localDate(now, snapshot.timeZone);
  const alertsEnabled = snapshot.alertsEnabled && officialAlertsEnabled();
  return {
    ...snapshot,
    forecast,
    daily: snapshot.daily.filter(({ date }) => date >= today),
    providerAlerts: alertsEnabled ? activeAlerts(snapshot.providerAlerts, now) : [],
    alertsEnabled
  };
}

async function requestWeather(endpoint, params) {
  const key = process.env.WEATHER_API_KEY?.trim();
  if (!key) throw new Error('WeatherAPI key is missing');
  const baseURL = new URL(process.env.WEATHER_API_URL?.trim() || 'https://api.weatherapi.com/v1');
  if (baseURL.protocol !== 'https:') throw new Error('WeatherAPI requires an HTTPS URL');
  baseURL.pathname = baseURL.pathname.replace(/\/+$/, '') + '/' + endpoint.replace(/^\/+/, '');
  try {
    const { data } = await axios.get(baseURL.href, {
      params: { ...params, key },
      timeout: 8000,
      maxRedirects: 0
    });
    return data;
  } catch (error) {
    if (error.response?.status === 429 || error.response?.data?.error?.code === 2007) {
      throw new Error('The weather provider has reached its request limit. Try again later.');
    }
    // Axios includes the credential in its request configuration.
    throw new Error('The weather provider is unavailable. Please try again later.');
  }
}

async function fetchSnapshot(lat, lng) {
  const days = Number(process.env.WEATHER_FORECAST_DAYS);
  const settings = {
    days: Number.isInteger(days) && days >= 1 && days <= 14 ? days : 3,
    alerts: officialAlertsEnabled(),
    aqi: flagEnabled(process.env.WEATHER_AQI_ENABLED)
  };
  const endpoint = process.env.WEATHER_FORECAST_ENDPOINT?.trim() || '/forecast.json';
  const data = await requestWeather(endpoint, {
    q: lat + ',' + lng,
    days: settings.days,
    alerts: settings.alerts ? 'yes' : 'no',
    aqi: settings.aqi ? 'yes' : 'no'
  });
  return normalizeSnapshot(data, settings);
}

async function getOfficialAlerts(lat, lng) {
  if (!officialAlertsEnabled()) return { alertsEnabled: false, alerts: [] };

  const endpoint = process.env.WEATHER_ALERTS_ENDPOINT?.trim() || '/alerts.json';
  const data = await requestWeather(endpoint, { q: lat + ',' + lng });
  return {
    alertsEnabled: true,
    alerts: activeAlerts(normalizeAlerts(data?.alerts?.alert), Date.now())
  };
}

async function getForecast(lat, lng) {
  const key = lat + ',' + lng;
  const saved = snapshots.get(key);
  const now = Date.now();
  const covered = getCoveredForecast(saved, now);
  if (covered && now - Date.parse(saved.fetchedAt) < freshFor &&
      covered.daily.length === saved.daily.length) return covered;

  if (!pending.has(key)) {
    const request = fetchSnapshot(lat, lng).then((snapshot) => {
      snapshots.delete(key);
      snapshots.set(key, snapshot);
      if (snapshots.size > 200) snapshots.delete(snapshots.keys().next().value);
      return snapshot;
    }).finally(() => pending.delete(key));
    pending.set(key, request);
  }

  try {
    const snapshot = getCoveredForecast(await pending.get(key));
    if (snapshot) return snapshot;
    throw new Error('No upcoming forecast hours are available for this location.');
  } catch (error) {
    const fallback = getCoveredForecast(saved);
    if (fallback) return { ...fallback, savedForecast: true };
    throw error;
  }
}

module.exports = { getForecast, getCoveredForecast, getOfficialAlerts, locations };
