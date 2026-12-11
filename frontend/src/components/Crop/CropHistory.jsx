import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiActivity, FiCamera, FiChevronDown, FiImage } from 'react-icons/fi';
import { cropAPI } from '../../services/api';
import { ToolEmpty, ToolHeader } from '../Dashboard/FarmerToolParts';
import { Feedback, Pagination, Panel } from '../Dashboard/WorkspaceParts';
import { formatDate, useWorkspaceData } from '../Dashboard/workspaceData';
import CropReport from './CropReport';
import cropFinding, { cropParts } from './cropFinding';

const pageSize = 6;

function HistoryEntry({ report }) {
  const [imageError, setImageError] = useState(false);
  const finding = cropFinding(report);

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
            <strong>{report.cropType || 'Unknown crop'}</strong>
            <span>{[cropParts[report.plantPart], formatDate(report.createdAt)].filter(Boolean).join(' · ')}</span>
            <span className="farmer-crop-tag" data-status={finding.status}>{finding.label}</span>
          </span>
          <FiChevronDown aria-hidden="true" />
        </summary>
        <div className="farmer-history-report"><CropReport report={report} /></div>
      </details>
    </li>
  );
}

export default function CropHistory() {
  const { data, loading, error, reload } = useWorkspaceData(cropAPI.getHistory);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const reports = Array.isArray(data) ? data : data?.analyses || [];
  const query = search.trim().toLowerCase();
  const filtered = reports.filter((report) => {
    const finding = cropFinding(report);
    const searchable = [report.cropType, cropParts[report.plantPart], report.detectedDisease, finding.label, report.observations].join(' ').toLowerCase();
    return (!filter || finding.status === filter) && searchable.includes(query);
  });
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const first = (currentPage - 1) * pageSize;
  const visible = filtered.slice(first, first + pageSize);

  return (
    <div className="workspace-page" aria-busy={loading}>
      <ToolHeader
        title="Crop history"
        description="Search your saved crop checks and open any report to review its findings."
        image="/media/field-team.jpg"
        action={<Link to="/crop/detect" className="workspace-button workspace-warm"><FiCamera aria-hidden="true" /> New crop check</Link>}
      />
      <Panel title="Saved crop checks">
        <div className="workspace-filter">
          <label>Search reports<input type="search" value={search} placeholder="Crop, plant part, or finding" onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></label>
          <label>Finding<select value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1); }}>
            <option value="">All findings</option>
            <option value="healthy">Healthy</option>
            <option value="issue">Reported issues</option>
            <option value="inconclusive">Inconclusive</option>
          </select></label>
        </div>
        {loading || error ? <Feedback loading={loading} error={error} onRetry={reload} /> : visible.length ? (
          <>
            <p className="workspace-text mb-3" aria-live="polite">Showing {first + 1}–{first + visible.length} of {filtered.length} {filtered.length === 1 ? 'report' : 'reports'}</p>
            <ul className="farmer-history-grid">
              {visible.map((report) => <HistoryEntry key={report._id} report={report} />)}
            </ul>
            <Pagination page={currentPage} hasMore={currentPage < pageCount} onChange={setPage} />
          </>
        ) : (
          <ToolEmpty
            icon={FiActivity}
            title={reports.length ? 'No matching reports' : 'No crop checks yet'}
            description={reports.length ? 'Try a different search or finding.' : 'Run your first crop check to start a history.'}
          />
        )}
      </Panel>
    </div>
  );
}
