import { createElement, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiAlertTriangle, FiArrowRight, FiBarChart2, FiCamera, FiCloudRain, FiInbox, FiLayers } from 'react-icons/fi';
import { farmerAPI } from '../../services/api';
import { FARMER_DONATE_PATH, getStoredUser } from '../../services/session';
import { Feedback, PageHeading, Panel, RefreshButton, RowList, StatCards } from './WorkspaceParts';
import { formatDate, useWorkspaceData } from './workspaceData';
import ReportAnalytics from './ReportAnalytics';
import { FarmWeatherPreview } from '../Weather/WeatherPanels';

const actions = [
  ['/crop/detect', 'Check for crop disease', FiCamera], ['/soil', 'Match crops to soil', FiLayers],
  ['/weather', 'View weather', FiCloudRain],
];

function InboxMessages({ messages, empty, busy, onRead }) {
  if (!messages.length) return <Feedback empty={empty} />;
  return messages.map((message) => (
    <article className={message.category === 'drought' ? 'workspace-mail workspace-mail-warning' : 'workspace-mail'} key={message._id}>
      <span className="workspace-tag">{message.read ? 'Read' : 'Unread'}</span>
      <time dateTime={message.createdAt}>{formatDate(message.createdAt)}</time>
      <h3>{message.subject}</h3><p className="workspace-text whitespace-pre-line">{message.message}</p>
      {!message.read && <div className="workspace-form-actions"><button className="workspace-button workspace-secondary" type="button" disabled={Boolean(busy)} onClick={() => onRead(message._id)}>{busy === message._id ? 'Saving…' : 'Mark as read'}</button></div>}
    </article>
  ));
}

function Inbox({ messages, onRead }) {
  const [busy, setBusy] = useState('');
  const warnings = messages.filter((message) => message.category === 'drought');
  const announcements = messages.filter((message) => message.category !== 'drought');
  async function markRead(id) {
    setBusy(id);
    try {
      await farmerAPI.markMessageRead(id);
      onRead();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not mark the announcement as read.');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="workspace-columns">
      <Panel title="Drought warnings" action={<a className="workspace-button workspace-secondary" href="https://knowledgeweb.ndma.go.ke/Public/Resources/Default.aspx?ID=7" target="_blank" rel="noreferrer">NDMA bulletins</a>}>
        <InboxMessages messages={warnings} empty="No drought warnings have been sent to your inbox." busy={busy} onRead={markRead} />
      </Panel>
      <Panel title="Recent announcements">
        <InboxMessages messages={announcements} empty="You haven’t received any announcements yet." busy={busy} onRead={markRead} />
      </Panel>
    </div>
  );
}

function FarmerOverview({ inbox }) {
  const { data, loading, error, reload } = useWorkspaceData(farmerAPI.getOverview);
  const displayName = getStoredUser()?.name;
  const name = typeof displayName === 'string' ? displayName.trim().split(/\s+/)[0] : '';
  const summary = data?.summary;
  const cropRows = (data?.cropRecords || []).map((record) => ({ id: record._id, title: record.cropType || 'Crop check', text: record.detectedDisease, tag: record.severity, date: record.createdAt }));
  const soilRows = (data?.soilRecords || []).map((record) => ({
    id: record._id,
    title: record.soilType && record.soilType !== 'unknown' ? record.soilType : 'Soil check',
    text: record.analysis?.summary || record.analysis?.photoObservations?.[0],
    date: record.createdAt,
  }));

  return (
    <div className="workspace-page" aria-busy={loading}>
      <PageHeading title={inbox ? 'Farmer inbox' : 'Farm overview'} description={inbox ? 'Read drought warnings and announcements sent by the Smart Farm AI team.' : 'Review recent checks and plan your next growing season.'} action={<RefreshButton onClick={reload} disabled={loading} />} />
      {inbox ? (
        data ? <Inbox messages={data.messages} onRead={reload} /> : <Feedback loading={loading} error={error} onRetry={reload} />
      ) : (
        <>
          <section className="workspace-banner">
            <img src="/media/irrigated-field.jpg" alt="" width="1240" height="698" />
            <div>
              <strong>{name ? 'Welcome, ' + name + '.' : 'Welcome to your farm.'}</strong>
              <p>Review your crop, soil, and weather reports in one place.</p>
              <Link className="workspace-button workspace-warm" to="/farmer-dashboard?view=reports"><FiBarChart2 aria-hidden="true" /> Report analytics</Link>
            </div>
          </section>
          <StatCards items={[
            { label: 'Crop checks', value: summary?.cropDetections, Icon: FiCamera },
            { label: 'Soil checks', value: summary?.soilDetections, Icon: FiLayers },
            { label: 'Unread drought warnings', value: summary?.unreadDroughtWarnings, detail: 'Farmer inbox', Icon: FiAlertTriangle },
            { label: 'Unread updates', value: summary?.unreadMessages, detail: 'Recent announcements', Icon: FiInbox },
          ]} />
          {summary?.unreadDroughtWarnings > 0 && (
            <Panel title="Unread drought warnings" action={<Link className="workspace-button workspace-secondary" to="/farmer-dashboard?view=inbox">Open inbox <FiArrowRight aria-hidden="true" /></Link>}>
              <p className="workspace-text">{data.messages.find((message) => message.category === 'drought' && !message.read)?.subject}</p>
            </Panel>
          )}
          <FarmWeatherPreview />
          <section>
            <h2 className="workspace-section-title">Farm tools</h2>
            <div className="workspace-tiles farmer-overview-tools">
              {actions.map(([to, label, Icon]) => <Link className="workspace-card" key={to} to={to}><span className="workspace-tile-icon">{createElement(Icon, { 'aria-hidden': true })}</span>{label}<FiArrowRight aria-hidden="true" /></Link>)}
            </div>
          </section>
          {data ? (
            <>
              <div className="workspace-columns">
                <Panel title="Recent crop checks" action={<Link className="workspace-button workspace-secondary" to="/crop/history">History</Link>}><RowList rows={cropRows} empty="Upload a crop photo to see your first check here." /></Panel>
                <Panel title="Recent soil checks" action={<Link className="workspace-button workspace-secondary" to="/soil">Soil tools</Link>}><RowList rows={soilRows} empty="Run a soil check to start your history." /></Panel>
              </div>
              <Panel title="Support Smart Farm AI" action={<Link className="workspace-button workspace-secondary" to={FARMER_DONATE_PATH}>Donate</Link>}>
                <p className="workspace-text">Farm tools are free to use. Optional donations help cover hosting, AI services, and maintenance.</p>
              </Panel>
            </>
          ) : <Feedback loading={loading} error={error} onRetry={reload} />}
        </>
      )}
    </div>
  );
}

export default function FarmerDashboard() {
  const [params] = useSearchParams();
  const view = params.get('view');
  if (view === 'reports') return <ReportAnalytics role="farmer" />;
  return <FarmerOverview inbox={view === 'inbox'} />;
}
