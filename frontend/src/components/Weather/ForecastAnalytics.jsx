import { useId, useState } from 'react';
import { BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, Tooltip } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { Feedback, Panel } from '../Dashboard/WorkspaceParts';
import { ForecastHighlights } from './WeatherPanels';
import { forecastDay, withUnit } from './weatherDisplay';

ChartJS.register(BarElement, CategoryScale, Legend, LinearScale, Tooltip);

const metrics = [
  { key: 'rainfall', label: 'Rainfall', unit: ' mm' },
  { key: 'rainChance', label: 'Rain chance', unit: '%' },
  { key: 'high', label: 'High temperature', unit: ' °C' },
  { key: 'low', label: 'Low temperature', unit: ' °C' },
];
const palette = ['#247860', '#356f9b'];

export default function ForecastAnalytics({ forecasts }) {
  const [selected, setSelected] = useState(metrics[0]);
  const tableId = useId();
  const dates = [...new Set(forecasts.flatMap(({ daily }) => daily.map(({ date }) => date)))].sort();
  const series = forecasts.map(({ location, daily }, index) => {
    const byDate = new Map(daily.map((day) => [day.date, day[selected.key]]));
    return {
      label: location,
      data: dates.map((date) => Number.isFinite(byDate.get(date)) ? byDate.get(date) : null),
      backgroundColor: palette[index % palette.length],
      borderRadius: 4,
      maxBarThickness: 50,
    };
  });
  const hasValues = series.some(({ data }) => data.some(Number.isFinite));
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      x: { grid: { display: false }, ticks: { autoSkip: true, maxTicksLimit: 7 } },
      y: {
        beginAtZero: true,
        suggestedMax: selected.key === 'rainChance' ? 100 : undefined,
        ticks: { callback: (value) => withUnit(value, selected.unit) },
      },
    },
    plugins: {
      legend: { display: forecasts.length > 1, position: 'bottom' },
      tooltip: { callbacks: { label: ({ dataset, raw }) => dataset.label + ' · ' + withUnit(raw, selected.unit) } },
    },
  };

  return (
    <Panel title={forecasts.length > 1 ? 'Forecast comparison' : 'Forecast analytics'}>
      {forecasts.length > 0 && (
        <div className="weather-analytics">
          <div className="weather-analysis-summary">
            {forecasts.map(({ location, daily }) => (
              <div key={location}>
                {forecasts.length > 1 && <h3>{location}</h3>}
                <ForecastHighlights daily={daily} />
              </div>
            ))}
          </div>
          <div className="weather-metric-switch" role="group" aria-label="Forecast measurement">
            {metrics.map((metric) => (
              <button key={metric.key} type="button" aria-pressed={selected.key === metric.key} onClick={() => setSelected(metric)}>
                {metric.label}
              </button>
            ))}
          </div>
          {hasValues ? (
            <>
              <div className="weather-analytics-chart">
                <Bar data={{ labels: dates.map(forecastDay), datasets: series }} options={options} role="img" aria-label={selected.label + ' by forecast day'} aria-describedby={tableId} />
              </div>
              <details className="weather-chart-data">
                <summary id={tableId}>View daily values</summary>
                <div className="workspace-table-wrap">
                  <table className="workspace-table">
                    <caption className="sr-only">{selected.label} by forecast day</caption>
                    <thead><tr><th scope="col">Date</th>{series.map(({ label }) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
                    <tbody>{dates.map((date, index) => (
                      <tr key={date}>
                        <th scope="row">{forecastDay(date)}</th>
                        {series.map(({ label, data }) => <td key={label}>{withUnit(data[index], selected.unit)}</td>)}
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </details>
            </>
          ) : <Feedback empty={selected.label + ' is unavailable for these forecast days.'} />}
        </div>
      )}
      {forecasts.length === 0 && <Feedback empty="Forecast analytics will appear when WeatherAPI.com returns data." />}
    </Panel>
  );
}
