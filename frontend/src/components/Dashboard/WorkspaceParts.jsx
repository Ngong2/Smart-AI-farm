import { createElement } from 'react';
import { FiArrowRight, FiRefreshCw } from 'react-icons/fi';
import { formatDate } from './workspaceData';

export function PageHeading({ title, description, action }) {
  return <div className="workspace-heading"><div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

export function RefreshButton({ onClick, disabled }) {
  return <button type="button" className="workspace-button workspace-secondary" onClick={onClick} disabled={disabled}><FiRefreshCw aria-hidden="true" /> Refresh</button>;
}

export function Feedback({ loading, error, onRetry, empty }) {
  if (error) return <div className="workspace-feedback" role="alert"><p>{error}</p>{onRetry && <button type="button" className="workspace-button workspace-secondary" onClick={onRetry}>Try again</button>}</div>;
  if (loading) return <p className="workspace-feedback" role="status">Loading…</p>;
  return empty ? <p className="workspace-feedback">{empty}</p> : null;
}

export function StatCards({ items }) {
  return <div className="workspace-stats">{items.map(({ label, value, detail, Icon }) => (
    <article className="workspace-card workspace-stat" key={label}>
      <div><p>{label}</p><strong>{value ?? '—'}</strong></div>
      <span className="workspace-tile-icon">{createElement(Icon, { 'aria-hidden': true })}</span>
      {detail && <small>{detail}</small>}
    </article>
  ))}</div>;
}

export function Panel({ title, action, children }) {
  return <section className="workspace-card workspace-panel"><div className="workspace-panel-heading"><h2>{title}</h2>{action}</div>{children}</section>;
}

export function RowList({ rows, empty }) {
  if (!rows.length) return <Feedback empty={empty} />;
  return <ul className="workspace-rows">{rows.map(({ id, title, text, date, tag }) => (
    <li key={id}><div><strong>{title}</strong>{text && <p>{text}</p>}</div><div>{tag && <span className="workspace-tag">{tag}</span>}{date && <small>{formatDate(date)}</small>}</div></li>
  ))}</ul>;
}

export function Pagination({ page, hasMore, onChange, disabled }) {
  if (page === 1 && !hasMore) return null;
  return <nav className="workspace-pagination" aria-label="Pagination"><button className="workspace-button workspace-secondary" type="button" disabled={page === 1 || disabled} onClick={() => onChange(page - 1)}>Previous</button><span>Page {page}</span><button className="workspace-button workspace-secondary" type="button" disabled={!hasMore || disabled} onClick={() => onChange(page + 1)}>Next <FiArrowRight aria-hidden="true" /></button></nav>;
}
