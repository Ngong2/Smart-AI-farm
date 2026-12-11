import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight, FiCloudRain, FiMail } from 'react-icons/fi';
import { adminAPI } from '../../services/api';
import { Feedback, PageHeading, Panel, RefreshButton } from '../Dashboard/WorkspaceParts';
import { CurrentConditions, ForecastDays, ForecastFreshness, OfficialWeatherAlerts, WeatherUpdateStatus } from './WeatherPanels';
import { useLiveWeather } from './useLiveWeather';
import { activeWeatherAlerts, withUnit } from './weatherDisplay';

const ForecastAnalytics = lazy(() => import('./ForecastAnalytics'));

export default function RegionalWeather({ compact = false }) {
  const weather = useLiveWeather(adminAPI.getWeather);
  const { data, loading, error, reload, updating } = weather;

  if (compact) {
    return (
      <Panel title="Turkana weather" action={<Link className="workspace-button workspace-secondary" to="/dashboard?view=weather">Weather monitor <FiArrowRight aria-hidden="true" /></Link>}>
        {data ? (
          <div className="weather-preview">
            <WeatherUpdateStatus weather={weather} showRefresh />
            <ul className="weather-region-summary">
              {data.map((town) => (
                <li key={town.town} className="weather-region-preview">
                  <div className="weather-region-heading">
                    <span className="workspace-tile-icon"><FiCloudRain aria-hidden="true" /></span>
                    <strong>{town.location}</strong>
                    {town.savedForecast && <span className="workspace-tag">Saved forecast</span>}
                  </div>
                  {town.unavailable ? <Feedback empty="Forecast unavailable" /> : (
                    <>
                      <CurrentConditions current={town.currentWeather} />
                      <dl className="weather-region-metrics">
                        <div><dt>Rain chance today</dt><dd>{withUnit(town.daily[0]?.rainChance, '%')}</dd></div>
                        <div><dt>Official alerts</dt><dd>{town.alertsEnabled ? activeWeatherAlerts(town).length : 'Disabled'}</dd></div>
                      </dl>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ) : <Feedback loading={loading} error={error} onRetry={reload} />}
      </Panel>
    );
  }

  return (
    <div className="workspace-page" aria-busy={loading}>
      <PageHeading title="Turkana weather monitor" description="Compare rainfall, temperature and official alerts in Kakuma and Lodwar." action={<RefreshButton onClick={reload} disabled={updating} />} />
      {data ? (
        <>
          <WeatherUpdateStatus weather={weather} />
          <div className="workspace-columns">
            {data.map((town) => (
              <Panel key={town.town} title={town.location}>
                {town.unavailable ? <Feedback empty="Weather is temporarily unavailable for this town." /> : (
                  <div className="weather-town">
                    <CurrentConditions current={town.currentWeather} />
                    <ForecastFreshness snapshot={town} />
                    <ForecastDays daily={town.daily} />
                    <section className="weather-town-alerts">
                      <h3>Official weather alerts</h3>
                      <OfficialWeatherAlerts snapshot={town} />
                    </section>
                  </div>
                )}
              </Panel>
            ))}
          </div>
          <Suspense fallback={<Feedback loading />}>
            <ForecastAnalytics forecasts={data.filter((town) => !town.unavailable)} />
          </Suspense>
        </>
      ) : <Feedback loading={loading} error={error} onRetry={reload} />}
      <div><Link className="workspace-button" to="/dashboard?view=messages"><FiMail aria-hidden="true" /> Open announcements</Link></div>
    </div>
  );
}
