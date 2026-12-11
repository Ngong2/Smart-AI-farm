import { createElement } from 'react';
import './farmer-tools.css';

export function ToolHeader({ title, description, image, action }) {
  return (
    <header className="farmer-tool-header" style={{ '--tool-photo': 'url(' + image + ')' }}>
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
        {action && <div className="farmer-tool-header-actions">{action}</div>}
      </div>
      <div className="farmer-tool-photo" aria-hidden="true" />
    </header>
  );
}

export function ToolEmpty({ icon, title, description, loading = false }) {
  return (
    <div className="farmer-tool-empty" role={loading ? 'status' : undefined}>
      <span className="farmer-tool-icon">{createElement(icon, { 'aria-hidden': true })}</span>
      <strong>{title}</strong>
      <p>{description}</p>
    </div>
  );
}

export function ToolFacts({ items }) {
  return (
    <dl className="farmer-tool-facts">
      {items.map(([label, value]) => (
        <div key={label}><dt>{label}</dt><dd>{value ?? '—'}</dd></div>
      ))}
    </dl>
  );
}
