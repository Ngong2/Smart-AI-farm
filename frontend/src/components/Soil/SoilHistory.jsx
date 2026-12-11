import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiChevronDown, FiImage, FiLayers } from 'react-icons/fi';
import { soilAPI } from '../../services/api';
import { ToolEmpty, ToolHeader } from '../Dashboard/FarmerToolParts';
import { Feedback, Pagination, Panel } from '../Dashboard/WorkspaceParts';
import { formatDate, useWorkspaceData } from '../Dashboard/workspaceData';
import SoilReport from './SoilReport';

function HistoryEntry({ report }) {
  const [imageError, setImageError] = useState(false);
  const photoCheck = !report.photoReportId && !report.analysis?.summary &&
    (report.imageUrl || report.analysis?.photoObservations?.length);
  const title = report.soilType && report.soilType !== 'unknown' ? report.soilType + ' soil' : 'Soil check';

  return (
    <li className="farmer-history-entry">
      <details className="farmer-tool-disclosure">
        <summary>
          <span className="farmer-history-photo">
            {report.imageUrl && !imageError
              ? <img src={report.imageUrl} alt="" loading="lazy" onError={() => setImageError(true)} />
              : <FiImage aria-hidden="true" />}
          </span>
          <span className="farmer-history-title">
            <strong>{title}</strong>
            <span>{photoCheck ? 'Photo check' : 'Soil recommendation'} · <time dateTime={report.createdAt}>{formatDate(report.createdAt)}</time></span>
          </span>
          <FiChevronDown aria-hidden="true" />
        </summary>
        <div className="farmer-history-report"><SoilReport report={report} /></div>
      </details>
    </li>
  );
}

export default function SoilHistory() {
  const [page, setPage] = useState(1);
  const load = useCallback(() => soilAPI.getHistory({ page }), [page]);
  const { data, hasMore, loading, error, reload } = useWorkspaceData(load);
  const reports = Array.isArray(data) ? data : [];

  return (
    <div className="workspace-page" aria-busy={loading}>
      <ToolHeader
        title="Soil history"
        description="Review your soil photo checks and recommendations from the last three months."
        image="/media/field-check.jpg"
        action={<Link to="/soil" className="workspace-button workspace-warm"><FiLayers aria-hidden="true" /> New soil check</Link>}
      />
      <Panel title="Saved soil checks">
        {loading || error ? <Feedback loading={loading} error={error} onRetry={reload} /> : reports.length ? (
          <ul className="farmer-history-grid">
            {reports.map((report) => <HistoryEntry key={report._id} report={report} />)}
          </ul>
        ) : (
          <ToolEmpty icon={FiLayers} title="No recent soil checks" description="Analyze a soil photo or generate a soil report to add an entry." />
        )}
        <Pagination page={page} hasMore={hasMore} onChange={setPage} disabled={loading} />
      </Panel>
    </div>
  );
}
