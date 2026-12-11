import { Link } from 'react-router-dom';
import { FiAlertTriangle, FiArrowRight, FiDroplet } from 'react-icons/fi';
import { weatherAPI } from '../../services/api';
import { Feedback, Panel, RefreshButton } from '../Dashboard/WorkspaceParts';
import { useLiveWeather, weatherRefreshMinutes } from './useLiveWeather';
import { activeWeatherAlerts, defaultZone, farmForecastTown, forecastDay, forecastHighlights, weatherTime, withUnit } from './weatherDisplay';
import './weather.css';

const loadFarmWeather = (signal) => weatherAPI.getForecast({ town: farmForecastTown() }, signal);

export function WeatherUpdateStatus({ weather, showRefresh = false }) {
  const { checkedAt, error, reload, updating } = weather;
  let status = 'Checks every ' + weatherRefreshMinutes + ' min while open';
  if (updating) status = 'Checking WeatherAPI.com…';
  else if (error) status = 'Weather update unavailable';

  return (
    <div className="weather-update">
      <div className="weather-update-status" role="status">
        <span className="weather-update-dot" data-state={updating ? 'checking' : error ? 'error' : 'ready'} aria-hidden="true" />
        <span>{status}</span>
        {checkedAt && <time dateTime={new Date(checkedAt).toISOString()}>Last checked {weatherTime(checkedAt, defaultZone)} EAT</time>}
      </div>
      {showRefresh && <RefreshButton onClick={reload} disabled={updating} />}
    </div>
  );
}

export function ForecastFreshness({ snapshot }) {
  const { observedAt, fetchedAt, timeZone, savedForecast } = snapshot;
  return (
    <p className="workspace-text weather-source">
      {observedAt && <time dateTime={new Date(observedAt).toISOString()}>Observed {weatherTime(observedAt, timeZone)}</time>}
      {fetchedAt && <time dateTime={new Date(fetchedAt).toISOString()}>Forecast fetched {weatherTime(fetchedAt, timeZone)}</time>}
      {savedForecast && <strong>Saved forecast</strong>}
    </p>
  );
}

export function ForecastDays({ daily }) {
  if (!daily.length) return <Feedback empty="Daily totals are unavailable." />;
  return (
    <ul className="weather-days">
      {daily.map((day) => (
        <li key={day.date}>
          <time dateTime={day.date}>{forecastDay(day.date)}</time>
          <strong>{withUnit(day.high, ' °C')} <span>/ {withUnit(day.low, ' °C')}</span></strong>
          {day.description && <p>{day.description}</p>}
          <small><FiDroplet aria-hidden="true" /> {withUnit(day.rainChance, '%')} chance · {withUnit(day.rainfall, ' mm')}</small>
        </li>
      ))}
    </ul>
  );
}

export function ForecastHighlights({ daily }) {
  const { rainfallTotal, wettestDay, hottestDay } = forecastHighlights(daily);
  return (
    <dl className="weather-highlights">
      <div>
        <dt>Forecast rainfall</dt>
        <dd>{withUnit(rainfallTotal, ' mm')}<small>{daily.length} {daily.length === 1 ? 'forecast day' : 'forecast days'}</small></dd>
      </div>
      <div>
        <dt>Wettest day</dt>
        <dd>{withUnit(wettestDay?.rainfall, ' mm')}{wettestDay?.rainfall > 0 && <small>{forecastDay(wettestDay.date)}</small>}</dd>
      </div>
      <div>
        <dt>Highest temperature</dt>
        <dd>{withUnit(hottestDay?.high, ' °C')}{hottestDay && <small>{forecastDay(hottestDay.date)}</small>}</dd>
      </div>
    </dl>
  );
}

export function OfficialWeatherAlerts({ snapshot }) {
  const { alertsEnabled, timeZone } = snapshot;
  const providerAlerts = activeWeatherAlerts(snapshot);
  if (!alertsEnabled) return <p className="workspace-text">Official alerts are disabled.</p>;
  if (!providerAlerts.length) return <p className="workspace-text">No active official alerts were reported.</p>;

  return (
    <ul className="weather-alerts">
      {providerAlerts.map((alert, index) => (
        <li key={alert.headline + index} className="weather-alert">
          <FiAlertTriangle aria-hidden="true" />
          <div>
            <strong>{alert.headline}</strong>
            {(alert.severity || alert.expiresAt) && <small>{[alert.severity, alert.expiresAt && 'Until ' + weatherTime(alert.expiresAt, timeZone)].filter(Boolean).join(' · ')}</small>}
            {alert.areas && <small>{alert.areas}</small>}
            {(alert.message || alert.instructions) && (
              <details><summary>Warning details</summary><p>{alert.message}</p><p>{alert.instructions}</p></details>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function CurrentConditions({ current }) {
  return (
    <div className="weather-conditions">
      <strong>{withUnit(current.temperature, ' °C')}</strong>
      <div><b>{current.description}</b><p>{withUnit(current.humidity, '%')} humidity · {withUnit(current.windSpeed, ' m/s')} wind</p></div>
    </div>
  );
}

export function FarmWeatherPreview() {
  const weather = useLiveWeather(loadFarmWeather);
  const { data, loading, error, reload } = weather;
  const alerts = data ? activeWeatherAlerts(data).length : 0;
  return (
    <Panel title="Farm weather" action={<Link className="workspace-button workspace-secondary" to="/weather">Forecast analytics <FiArrowRight aria-hidden="true" /></Link>}>
      {data ? (
        <div className="weather-preview">
          <WeatherUpdateStatus weather={weather} showRefresh />
          <div className="weather-preview-grid">
            <div className="weather-current-summary">
              <p className="weather-location-name">{data.location}</p>
              <CurrentConditions current={data.currentWeather} />
              {data.daily[0] && <p className="workspace-text">Today · {withUnit(data.daily[0].rainChance, '%')} chance of rain</p>}
              {alerts > 0 && <p className="weather-alert-count"><FiAlertTriangle aria-hidden="true" /> {alerts} official weather {alerts === 1 ? 'alert' : 'alerts'}</p>}
            </div>
            <ForecastHighlights daily={data.daily} />
          </div>
          <ForecastFreshness snapshot={data} />
        </div>
      ) : <Feedback loading={loading} error={error} onRetry={reload} />}
    </Panel>
  );
}
