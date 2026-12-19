import { useCallback, useEffect, useRef, useState } from 'react';
import { FiAlertTriangle, FiCamera, FiCloudRain, FiDownload, FiLayers, FiSearch, FiTrash2, FiUpload, FiX } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { adminAPI, farmerAPI } from '../../services/api';
import { cropIssueTypes, cropParts } from '../Crop/cropFinding';
import { Feedback, PageHeading, Pagination, Panel, StatCards } from './WorkspaceParts';
import { formatDate, useWorkspaceData } from './workspaceData';
import './report-analytics.css';

const categories = {
  crop: { label: 'Crop health', Icon: FiCamera },
  soil: { label: 'Soil health', Icon: FiLayers },
  weather: { label: 'Weather', Icon: FiCloudRain },
};

const reportFields = {
  diagnosis: ['Finding'],
  plantPart: ['Plant part'],
  issueType: ['Finding type'],
  severity: ['Severity'],
  confidence: ['Confidence', '%'],
  status: ['Analysis status'],
  measuredPh: ['Measured pH'],
  reportedPh: ['Reported pH assessment'],
  fertility: ['Fertility'],
  organicMatter: ['Organic matter'],
  nutrientChecks: ['Suggested nutrient checks'],
  temperature: ['Temperature', ' °C'],
  humidity: ['Humidity', '%'],
  windSpeed: ['Wind speed', ' m/s'],
  conditions: ['Conditions'],
};

const templates = {
  crop: { cropType: 'maize', detectedDisease: 'Common Rust', severity: 'Medium', confidence: 85, location: 'Kakuma' },
  soil: { soilType: 'sandy', measuredPh: 7, analysis: { findings: [{ issue: 'Poor water retention', evidence: 'Soil drains quickly after irrigation.' }] } },
  weather: {
    location: 'Kakuma',
    currentWeather: { temperature: 35, humidity: 25, windSpeed: 4, description: 'Hot and dry' },
    advice: { alerts: [{ type: 'High temperature', date: '2026-01-25T12:00:00+03:00', severity: 'high', message: 'High temperatures were recorded.' }] },
  },
};

function ReportDialog({ title, onClose, busy, children }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="report-dialog"
      aria-labelledby="report-dialog-title"
      onClose={onClose}
      onCancel={(event) => { if (busy) event.preventDefault(); }}
    >
      <div className="report-dialog-header">
        <h2 id="report-dialog-title">{title}</h2>
        <button type="button" className="workspace-icon-button" aria-label="Close dialog" disabled={busy} onClick={() => dialog.current.close()}>
          <FiX aria-hidden="true" />
        </button>
      </div>
      <div className="report-dialog-body">{children}</div>
    </dialog>
  );
}

function ImportReports({ initialCategory, isAdmin, importReports, onClose, onImported }) {
  const [category, setCategory] = useState(initialCategory === 'all' ? 'crop' : initialCategory);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const template = [{
    ...(isAdmin ? { farmerEmail: 'farmer@example.com' } : {}),
    createdAt: '2026-01-25',
    ...templates[category],
  }];

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const file = new FormData(event.currentTarget).get('file');
    setError('');
    if (!file?.size || file.size > 96 * 1024) {
      setError('Choose a JSON file under 96 KB.');
      return;
    }

    setBusy(true);
    try {
      let records;
      try {
        records = JSON.parse((await file.text()).replace(/^\uFEFF/, ''));
      } catch {
        setError('The file contains invalid JSON. Compare it with the template and try again.');
        return;
      }

      if (!Array.isArray(records) || !records.length || records.length > 50) {
        setError('Enter an array of 1 to 50 reports.');
        return;
      }

      const { data } = await importReports(category, records);
      onImported(data);
    } catch (error) {
      setError(error.response?.data?.message || 'Could not import the reports. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ReportDialog title="Import reports" onClose={onClose} busy={busy}>
      <p className="workspace-text">
        Import up to 50 reports of one category. {isAdmin
          ? 'Use a registered farmer’s email and enter each report’s original date.'
          : 'Enter each report’s original date. Reports are saved to your account.'}
      </p>
      <form className="workspace-form mt-4" onSubmit={submit}>
        <label>
          Category
          <select value={category} disabled={busy} onChange={(event) => { setCategory(event.target.value); setError(''); }}>
            {Object.entries(categories).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <a className="workspace-button workspace-secondary" href={'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(template, null, 2))} download={category + '-report-template.json'}>
          <FiDownload aria-hidden="true" /> Download JSON template
        </a>
        <label>
          JSON file
          <input key={category} name="file" type="file" accept=".json,application/json" disabled={busy} required />
        </label>
        <Feedback error={error} />
        <button className="workspace-button" type="submit" disabled={busy}>
          <FiUpload aria-hidden="true" /> {busy ? 'Importing…' : 'Import reports'}
        </button>
      </form>
    </ReportDialog>
  );
}

function ReportDetails({ report, onClose, deleteReport, onDeleted }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { category, fields, issues, location, owner } = report;
  const title = report.title || categories[category].label + ' report';

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await deleteReport(category, report._id);
      onDeleted();
    } catch (error) {
      if (error.response?.status === 404) {
        onDeleted('The report was already removed.');
        return;
      }
      setError(error.response?.data?.message || 'Could not delete the report. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ReportDialog title={title} onClose={onClose} busy={busy}>
      <p className="report-meta">
        <span className="workspace-tag" data-category={category}>{categories[category].label}</span>
        <span>{formatDate(report.createdAt)}</span>
        {owner?.name && <span>{owner.name}</span>}
        {location && location !== report.title && <span>{location}</span>}
        {report.source === 'import' && <span>Imported</span>}
      </p>

      {report.note && <p className="workspace-text mt-3">{report.note}</p>}
      <dl className="report-facts">
        {Object.entries(reportFields).map(([key, [label, unit = '']]) => {
          if (key === 'reportedPh' && fields?.measuredPh != null) return null;
          const rawValue = fields?.[key];
          const value = key === 'plantPart' ? cropParts[rawValue] : key === 'issueType' ? cropIssueTypes[rawValue] : rawValue;
          return value != null && value !== '' ? <div key={key}><dt>{label}</dt><dd>{value}{unit}</dd></div> : null;
        })}
      </dl>

      <h3 className="workspace-section-title">Reported issues</h3>
      {issues.length ? (
        <ul className="report-findings">
          {issues.map(({ title, severity, date, evidence, recommendation, prevention, verification, organicMethods }, index) => (
            <li key={title + '-' + index}>
              <div className="report-meta">
                <strong>{title}</strong>
                {severity && severity.toLowerCase() !== 'none' && <span className="workspace-tag" data-severity={severity.toLowerCase()}>{severity}</span>}
                {date && <time dateTime={date}>{formatDate(date)}</time>}
              </div>
              {evidence && <p className="workspace-text">{evidence}</p>}
              {recommendation && <p className="workspace-text"><strong>Recommended action</strong> {recommendation}</p>}
              {prevention && <p className="workspace-text"><strong>Prevention</strong> {prevention}</p>}
              {verification && <p className="workspace-text"><strong>How to verify</strong> {verification}</p>}
              {organicMethods && <p className="workspace-text"><strong>Organic methods</strong> {organicMethods}</p>}
            </li>
          ))}
        </ul>
      ) : <Feedback empty="No issues are recorded in this report." />}

      {fields?.yieldProtection && (
        <section className="mt-4">
          <h3 className="workspace-section-title">Protect your harvest</h3>
          <p className="workspace-text">{fields.yieldProtection}</p>
        </section>
      )}

      {deleteReport && <div className="report-delete">
        {confirming ? (
          <>
            <p className="workspace-text">Delete this report from admin and farmer history? This action is permanent.</p>
            <Feedback error={error} />
            <div className="workspace-form-actions">
              <button type="button" className="workspace-button workspace-danger" onClick={remove} disabled={busy}>
                {busy ? 'Deleting…' : 'Delete permanently'}
              </button>
              <button type="button" className="workspace-button workspace-secondary" disabled={busy} onClick={() => { setConfirming(false); setError(''); }}>Cancel</button>
            </div>
          </>
        ) : (
          <button type="button" className="workspace-button workspace-danger" onClick={() => setConfirming(true)}>
            <FiTrash2 aria-hidden="true" /> Delete report
          </button>
        )}
      </div>}
    </ReportDialog>
  );
}

function Analytics({ data, category }) {
  const active = Object.entries(categories).filter(([key]) => category === 'all' || key === category);
  const flagged = Object.values(data.categories).reduce((sum, item) => sum + item.flagged, 0);
  const maxIssues = data.topIssues[0]?.reports || 1;

  return (
    <>
      <StatCards items={[
        ...active.map(([key, { label, Icon }]) => ({ label, Icon, value: data.categories[key].reports })),
        { label: 'Reports with issues', value: flagged, Icon: FiAlertTriangle },
      ]} />
      <div className="workspace-columns">
        <Panel title="Share of reports with issues">
          <ul className="report-bars">
            {active.map(([key, { label }]) => {
              const { reports, flagged } = data.categories[key];
              const rate = reports ? Math.round(flagged * 100 / reports) : 0;
              return (
                <li key={key}>
                  <div><strong>{label}</strong><span>{flagged} of {reports} {reports > 0 && '(' + rate + '%)'}</span></div>
                  <meter data-category={key} aria-label={label + ' reports with issues'} min={0} max={Math.max(reports, 1)} value={flagged} />
                </li>
              );
            })}
          </ul>
        </Panel>
        <Panel title="Most reported issues">
          {data.topIssues.length ? (
            <ul className="report-bars">
              {data.topIssues.map(({ category, title, reports }) => (
                <li key={category + '-' + title}>
                  <div>
                    <strong>{title} <small>{categories[category].label}</small></strong>
                    <span>{reports}</span>
                  </div>
                  <meter data-category={category} min={0} max={maxIssues} value={reports} aria-hidden="true" />
                </li>
              ))}
            </ul>
          ) : <Feedback empty="No recorded issues match these filters." />}
        </Panel>
      </div>
    </>
  );
}

export default function ReportAnalytics({ role }) {
  const isAdmin = role === 'admin';
  const reportAPI = isAdmin ? adminAPI : farmerAPI;
  const [filters, setFilters] = useState({ category: 'all', days: '0', q: '', issues: '0' });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [showImport, setShowImport] = useState(false);
  const load = useCallback(() => reportAPI.getReports({ ...filters, page }), [reportAPI, filters, page]);
  const { data, hasMore, loading, error, reload } = useWorkspaceData(load);

  function filterReports(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setFilters({
      category: form.get('category'),
      days: form.get('days'),
      q: form.get('q').trim(),
      issues: form.has('issues') ? '1' : '0',
    });
    setPage(1);
  }

  function afterImport({ imported, skipped }) {
    setShowImport(false);
    toast.success(imported + ' imported' + (skipped ? ', ' + skipped + ' already present.' : '.'));
    reload();
  }

  function afterDelete(message = 'Report deleted.') {
    setSelected(null);
    toast.success(message);
    if (data?.rows.length === 1 && page > 1) setPage(page - 1);
    else reload();
  }

  return (
    <div className="workspace-page report-analytics">
      <PageHeading
        title="Report analytics"
        description={isAdmin
          ? 'Track crop disease, soil health, and weather issues across saved field reports.'
          : 'Review crop disease, soil health, and weather issues in your saved reports.'}
        action={<button className="workspace-button" type="button" onClick={() => setShowImport(true)}><FiUpload aria-hidden="true" /> Import reports</button>}
      />
      <Panel title="Filters">
        <form className="report-filter workspace-filter" onSubmit={filterReports}>
          <label>
            Find reports
            <input type="search" name="q" placeholder={isAdmin ? 'Farmer, location, or issue' : 'Location or issue'} maxLength={100} />
          </label>
          <label>
            Category
            <select name="category">
              <option value="all">All categories</option>
              {Object.entries(categories).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>
            Period
            <select name="days">
              <option value="0">All time</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </select>
          </label>
          <label className="report-checkbox"><input type="checkbox" name="issues" /> Reports with issues only</label>
          <button className="workspace-button" type="submit"><FiSearch aria-hidden="true" /> Apply filters</button>
        </form>
      </Panel>

      <Feedback loading={loading} error={error} onRetry={reload} />
      {data && (
        <>
          <Analytics data={data} category={filters.category} />
          <Panel title="Saved reports" action={<span className="report-count" role="status">{data.total} {data.total === 1 ? 'report' : 'reports'}</span>}>
            {data.rows.length ? (
              <div className="workspace-table-wrap" tabIndex={0} role="region" aria-label="Saved reports table">
                <table className="workspace-table workspace-records report-table">
                  <thead><tr><th scope="col">Report</th><th scope="col">{isAdmin ? 'Farmer and location' : 'Location'}</th><th scope="col">Issues</th><th scope="col">Recorded</th><th scope="col">Action</th></tr></thead>
                  <tbody>
                    {data.rows.map((report) => (
                      <tr key={report.category + '-' + report._id}>
                        <td>
                          <strong>{report.title || categories[report.category].label}</strong>
                          <span className="report-table-meta">{categories[report.category].label}{report.source === 'import' && ' · Imported'}</span>
                        </td>
                        <td data-label={isAdmin ? 'Farmer and location' : 'Location'}>
                          <div>{isAdmin ? <>{report.owner?.name || '—'}{report.location && <span>{report.location}</span>}</> : report.location || '—'}</div>
                        </td>
                        <td data-label="Issues">
                          <div>{report.issues.length ? (
                            <><strong>{report.issues[0].title}</strong>{report.issues.length > 1 && <span>+{report.issues.length - 1} more</span>}</>
                          ) : 'None recorded'}</div>
                        </td>
                        <td data-label="Recorded">{formatDate(report.createdAt)}</td>
                        <td><button className="workspace-button workspace-secondary" type="button" aria-label={'View ' + (report.title || categories[report.category].label) + ' report'} onClick={() => setSelected(report)}>View</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <Feedback empty="No saved reports match these filters." />}
            <Pagination page={page} hasMore={hasMore} onChange={setPage} disabled={loading} />
          </Panel>
        </>
      )}
      {showImport && <ImportReports initialCategory={filters.category} isAdmin={isAdmin} importReports={reportAPI.importReports} onClose={() => setShowImport(false)} onImported={afterImport} />}
      {selected && <ReportDetails report={selected} onClose={() => setSelected(null)} deleteReport={reportAPI.deleteReport} onDeleted={afterDelete} />}
    </div>
  );
}
