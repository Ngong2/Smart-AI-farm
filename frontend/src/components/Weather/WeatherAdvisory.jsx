import { useCallback, useState } from 'react';
import { CategoryScale, Chart as ChartJS, Filler, LinearScale, LineElement, PointElement, Tooltip } from 'chart.js';
import { Line } from 'react-chartjs-2';
import { FiChevronDown, FiCloudRain, FiDroplet, FiMapPin, FiThermometer, FiWind } from 'react-icons/fi';
import { weatherAPI } from '../../services/api';
import { ToolHeader } from '../Dashboard/FarmerToolParts';
import { Feedback, Panel, RefreshButton, StatCards } from '../Dashboard/WorkspaceParts';
import ForecastAnalytics from './ForecastAnalytics';
import { ForecastDays, ForecastFreshness, OfficialWeatherAlerts, WeatherUpdateStatus } from './WeatherPanels';
import { useLiveWeather } from './useLiveWeather';
import { activeWeatherAlerts, defaultZone, farmForecastTown, forecastDay, weatherTime, withUnit } from './weatherDisplay';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Filler);

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  interaction: { intersect: false, mode: 'index' },
  scales: { x: { ticks: { maxTicksLimit: 8 }, grid: { display: false } } },
};
const firstHours = 6;
const hourlyMetrics = [
  { key: 'temperature', label: 'Temperature', unit: ' °C' },
  { key: 'rainfall', label: 'Rainfall', unit: ' mm' },
  { key: 'rainChance', label: 'Rain chance', unit: '%' },
];

function ForecastChart({ forecast, timeZone }) {
  const [metric, setMetric] = useState(hourlyMetrics[0]);
  const temperature = metric.key === 'temperature';
  const values = forecast.map((hour) => Number.isFinite(hour[metric.key]) ? hour[metric.key] : null);
  const chart = {
    labels: forecast.map((hour) => weatherTime(hour.date, timeZone, { weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })),
    datasets: [{
      label: metric.label,
      data: values,
      borderColor: temperature ? '#2f6149' : '#35697d',
      backgroundColor: temperature ? '#8eb79e3b' : '#88b1c33d',
      fill: true,
      pointRadius: 2,
      tension: temperature ? 0.22 : 0,
    }],
  };
  const options = {
    ...chartOptions,
    scales: {
      ...chartOptions.scales,
      y: {
        beginAtZero: !temperature,
        max: metric.key === 'rainChance' ? 100 : undefined,
        ticks: { callback: (value) => withUnit(value, metric.unit) },
      },
    },
    plugins: { tooltip: { callbacks: { label: ({ raw }) => withUnit(raw, metric.unit) } } },
  };

  return (
    <Panel title="Hourly outlook">
      {forecast.length ? (
        <>
          <div className="farmer-tool-tabs" role="group" aria-label="Chart measurement">
            {hourlyMetrics.map((option) => (
              <button key={option.key} type="button" aria-pressed={metric.key === option.key} onClick={() => setMetric(option)}>{option.label}</button>
            ))}
          </div>
          {values.some(Number.isFinite) ? (
            <div className="farmer-weather-chart">
              <Line data={chart} options={options} role="img" aria-label={'Hourly ' + metric.label.toLowerCase() + ' chart. The forecast table contains the same values.'} />
            </div>
          ) : <Feedback empty={metric.label + ' is unavailable for these forecast hours.'} />}
        </>
      ) : <Feedback empty="Hourly measurements are unavailable for this forecast." />}
    </Panel>
  );
}

function ForecastTable({ forecast, timeZone }) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? forecast : forecast.slice(0, firstHours);
  return (
    <Panel title="Hourly forecast">
      {visible.length ? (
        <>
          <div className="workspace-table-wrap">
            <table className="workspace-table workspace-records farmer-weather-table">
              <thead><tr><th scope="col">Local time</th><th scope="col">Temperature</th><th scope="col">Rain chance</th><th scope="col">Rain</th><th scope="col">Wind</th><th scope="col">Humidity</th></tr></thead>
              <tbody>{visible.map((hour) => <tr key={hour.date}>
                <td>{weatherTime(hour.date, timeZone)}</td>
                <td data-label="Temperature">{withUnit(hour.temperature, ' °C')}</td>
                <td data-label="Rain chance">{withUnit(hour.rainChance, '%')}</td>
                <td data-label="Rain">{withUnit(hour.rainfall, ' mm')}</td>
                <td data-label="Wind">{withUnit(hour.windSpeed, ' m/s')}</td>
                <td data-label="Humidity">{withUnit(hour.humidity, '%')}</td>
              </tr>)}</tbody>
            </table>
          </div>
          {forecast.length > firstHours && (
            <button type="button" className="workspace-button workspace-secondary mt-3" aria-expanded={showAll} onClick={() => setShowAll((current) => !current)}>
              <FiChevronDown className={showAll ? 'rotate-180' : undefined} aria-hidden="true" />
              {showAll ? 'Show first ' + firstHours + ' hours' : 'Show all ' + forecast.length + ' forecast hours'}
            </button>
          )}
        </>
      ) : <Feedback empty="There are no hours to display." />}
    </Panel>
  );
}

function HourlyWeather({ snapshot }) {
  const { forecast, daily, timeZone } = snapshot;
  const [day, setDay] = useState('');
  const dayFormat = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone });
  const visible = day ? forecast.filter((hour) => dayFormat.format(new Date(hour.date)) === day) : forecast.slice(0, 24);
  return (
    <div className="farmer-tool-stack">
      <label className="weather-hour-filter">
        Forecast period
        <select className="workspace-button workspace-secondary farmer-weather-location" value={day} onChange={(event) => setDay(event.target.value)}>
          <option value="">Next 24 hours</option>
          {daily.map(({ date }) => <option key={date} value={date}>{forecastDay(date)}</option>)}
        </select>
      </label>
      <ForecastChart forecast={visible} timeZone={timeZone} />
      <ForecastTable key={day} forecast={visible} timeZone={timeZone} />
    </div>
  );
}

export default function WeatherAdvisory() {
  const [locationParams, setLocationParams] = useState(() => ({ town: farmForecastTown() }));
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const loadForecast = useCallback((signal) => weatherAPI.getAdvice(locationParams, signal), [locationParams]);
  const refreshForecast = useCallback((signal) => weatherAPI.getForecast(locationParams, signal), [locationParams]);
  const weather = useLiveWeather(loadForecast, refreshForecast);
  const { data, loading, error, reload, updating } = weather;
  const current = data?.currentWeather;
  const timeZone = data?.timeZone || defaultZone;
  const showAlerts = data && (!data.alertsEnabled || activeWeatherAlerts(data).length > 0);
  const nextHours = data?.forecast.slice(0, 24) || [];
  const rainfall = nextHours.length ? nextHours.reduce((total, hour) => total + hour.rainfall, 0) : null;

  function useDeviceLocation() {
    if (!navigator.geolocation) {
      setLocationError('Location access is unavailable in this browser. Choose a town to get a forecast.');
      return;
    }
    setLocating(true);
    setLocationError('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocationParams({ latitude: coords.latitude.toFixed(2), longitude: coords.longitude.toFixed(2) });
        setLocating(false);
      },
      ({ code }) => {
        setLocationError(code === 1 ? 'Location access is blocked. Choose a town or allow location access in your browser.' : 'Could not find your location. Choose a town or try again.');
        setLocating(false);
      },
      { timeout: 10000, maximumAge: 300000 }
    );
  }

  return (
    <div className="workspace-page" aria-busy={loading}>
      <ToolHeader
        title="Weather advisory"
        description={data?.location ? data.location + ' · ' + (timeZone === defaultZone ? 'East Africa Time' : timeZone) : 'Plan fieldwork with daily forecasts, hourly weather and alerts.'}
        image="/media/irrigated-field.jpg"
        action={(
          <div className="farmer-tool-actions weather-location-actions">
            <select
              className="workspace-button workspace-secondary farmer-weather-location"
              aria-label="Forecast location"
              value={locationParams.town ?? 'device'}
              disabled={locating}
              onChange={({ target: { value } }) => {
                setLocationError('');
                setLocationParams({ town: value });
              }}
            >
              <option value="kakuma">Kakuma</option>
              <option value="lodwar">Lodwar</option>
              {locationParams.latitude != null && <option value="device">Device location</option>}
            </select>
            <button type="button" className="workspace-button workspace-warm" onClick={useDeviceLocation} disabled={locating}>
              <FiMapPin aria-hidden="true" /> {locating ? 'Getting location…' : 'Use device location'}
            </button>
            <RefreshButton onClick={reload} disabled={updating || locating} />
          </div>
        )}
      />
      {locationError && <p className="farmer-tool-error" role="alert">{locationError}</p>}
      {!data ? <Feedback loading={loading} error={error} onRetry={reload} /> : (
        <>
          <WeatherUpdateStatus weather={weather} />
          {data.savedForecast && <p className="workspace-feedback" role="status">Showing the forecast saved at {weatherTime(data.fetchedAt, timeZone)}. A new forecast is temporarily unavailable.</p>}
          <ForecastFreshness snapshot={data} />
          <StatCards items={[
            { label: 'Temperature', value: withUnit(current?.temperature, ' °C'), detail: current?.description, Icon: FiThermometer },
            { label: 'Humidity', value: withUnit(current?.humidity, '%'), Icon: FiDroplet },
            { label: 'Wind', value: withUnit(current?.windSpeed, ' m/s'), Icon: FiWind },
            { label: 'Forecast rainfall', value: withUnit(rainfall, ' mm'), detail: nextHours.length + ' forecast hours', Icon: FiCloudRain },
          ]} />
          <Panel title={data.daily.length + '-day outlook'}><ForecastDays daily={data.daily} /></Panel>
          <ForecastAnalytics forecasts={[data]} />
          <div className={showAlerts ? 'farmer-tool-columns farmer-weather-columns' : undefined}>
            <HourlyWeather key={data.location + data.daily[0]?.date} snapshot={data} />
            {showAlerts && <Panel title="Official weather alerts"><OfficialWeatherAlerts snapshot={data} /></Panel>}
          </div>
        </>
      )}
    </div>
  );
}
