import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiArrowRight, FiCamera, FiInbox, FiLayers, FiLink, FiMail, FiUsers } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { adminAPI } from '../../services/api';
import { Feedback, OverviewBanner, PageHeading, Pagination, Panel, RefreshButton, StatCards } from './WorkspaceParts';
import { formatDate, useWorkspaceData } from './workspaceData';
import ReportAnalytics from './ReportAnalytics';
import PaymentReadiness from './PaymentReadiness';
import PartnerOrganizations from './PartnerOrganizations';
import RegionalWeather from '../Weather/RegionalWeather';

const categories = ['general', 'crop', 'soil', 'weather', 'drought', 'rain'];
const formatLabel = (value) => value.charAt(0).toUpperCase() + value.slice(1);

function Directory() {
  const { data, loading, error, reload } = useWorkspaceData(adminAPI.getUsers);
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [page, setPage] = useState(1);
  const locations = [...new Set((data || []).map((farmer) => farmer.location).filter(Boolean))].sort();
  const needle = query.trim().toLowerCase();
  const matches = (data || []).filter((farmer) => {
    const searchable = [farmer.name, farmer.email, ...(farmer.primaryCrops || [])].join(' ').toLowerCase();
    return (!location || farmer.location === location) && searchable.includes(needle);
  });
  const limit = 15;
  const rows = matches.slice((page - 1) * limit, page * limit);

  return (
    <div className="workspace-page">
      <PageHeading title="Farmer directory" description="Find accounts by name, email, crop, or location." action={<RefreshButton onClick={reload} disabled={loading} />} />
      <Panel title="Registered farmers">
        <div className="workspace-filter">
          <label>Search farmers<input type="search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Name, email, or crop" /></label>
          <label>Location<select value={location} onChange={(event) => { setLocation(event.target.value); setPage(1); }}><option value="">All locations</option>{locations.map((name) => <option key={name}>{name}</option>)}</select></label>
        </div>
        <Feedback loading={loading} error={error} onRetry={reload} empty={data && !matches.length ? 'No farmers match these filters.' : ''} />
        {rows.length > 0 && <div className="workspace-table-wrap"><table className="workspace-table workspace-records">
          <thead><tr><th scope="col">Farmer</th><th scope="col">Location</th><th scope="col">Primary crops</th><th scope="col">Joined</th></tr></thead>
          <tbody>{rows.map((person) => <tr key={person._id}>
            <td><strong>{person.name}</strong><span>{person.email}</span></td>
            <td data-label="Location">{person.location || '—'}</td>
            <td data-label="Primary crops">{person.primaryCrops?.join(', ') || '—'}</td>
            <td data-label="Joined">{formatDate(person.createdAt)}</td>
          </tr>)}</tbody>
        </table></div>}
        <Pagination page={page} hasMore={matches.length > page * limit} onChange={setPage} disabled={loading} />
      </Panel>
    </div>
  );
}

function ComposeAnnouncement({ onSent }) {
  const users = useWorkspaceData(adminAPI.getUsers);
  const [target, setTarget] = useState('all');
  const [pending, setPending] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    setPending(true);
    try {
      await adminAPI.sendMessage(values);
      form.reset();
      setTarget('all');
      onSent();
      toast.success('Announcement published.');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not publish the announcement.');
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="workspace-form" onSubmit={submit}>
      <label>Audience<select name="targetType" value={target} onChange={(event) => setTarget(event.target.value)}><option value="all">All farmers</option><option value="user">One farmer</option></select></label>
      {target === 'user' && <>
        <label>Recipient<select name="recipientId" required disabled={!users.data?.length}><option value="">Choose a farmer</option>{users.data?.map((user) => <option value={user._id} key={user._id}>{user.name} ({user.email})</option>)}</select></label>
        <Feedback error={users.error} loading={users.loading} onRetry={users.reload} empty={users.data?.length === 0 ? 'No farmers have registered yet.' : ''} />
      </>}
      <label>Category<select name="category">{categories.map((category) => <option value={category} key={category}>{category === 'drought' ? 'Drought warning' : formatLabel(category)}</option>)}</select></label>
      <label>Subject<input name="subject" required maxLength={120} /></label>
      <label>Message<textarea name="message" required rows={5} maxLength={1000} /></label>
      <button type="submit" className="workspace-button" disabled={pending || (target === 'user' && !users.data?.length)}><FiMail aria-hidden="true" />{pending ? 'Publishing…' : 'Publish announcement'}</button>
    </form>
  );
}

function Announcements() {
  const { data, loading, error, reload } = useWorkspaceData(adminAPI.getOverview);
  return (
    <div className="workspace-page">
      <PageHeading title="Announcements" description="Publish drought warnings, crop, soil, and weather updates to the farmer inbox." action={<RefreshButton onClick={reload} disabled={loading} />} />
      <div className="workspace-columns">
        <Panel title="New announcement"><ComposeAnnouncement onSent={reload} /></Panel>
        <Panel title="Recently published">
          <Feedback loading={loading} error={error} onRetry={reload} empty={data?.recentMessages.length === 0 ? 'No announcements published yet.' : ''} />
          {data?.recentMessages.map((message) => <article className="workspace-mail" key={message._id}>
            <span className="workspace-tag">{message.targetType === 'all' ? 'All farmers' : message.recipientId?.name || 'One farmer'}</span>
            {message.category === 'drought' && <span className="workspace-tag ml-2">Drought warning</span>}
            <time dateTime={message.createdAt}>{formatDate(message.createdAt)}</time>
            <h3>{message.subject}</h3><p className="workspace-text">{message.message}</p>
          </article>)}
        </Panel>
      </div>
    </div>
  );
}

function SupportInbox() {
  const [status, setStatus] = useState('open');
  const [topic, setTopic] = useState('');
  const [page, setPage] = useState(1);
  const [updating, setUpdating] = useState('');
  const load = useCallback(() => adminAPI.getSupportRequests(status, page, topic || undefined), [status, page, topic]);
  const { data, loading, error, hasMore, reload } = useWorkspaceData(load);
  async function changeStatus(id) {
    const next = status === 'open' ? 'resolved' : 'open';
    setUpdating(id);
    try {
      await adminAPI.updateSupportRequest(id, next);
      if (data.length === 1 && page > 1) setPage(page - 1);
      reload();
      toast.success(next === 'resolved' ? 'Request resolved.' : 'Request reopened.');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not update the request.');
    } finally {
      setUpdating('');
    }
  }
  return (
    <div className="workspace-page">
      <PageHeading title="Support inbox" description="Review support requests and partnership inquiries from the website." action={<RefreshButton onClick={reload} disabled={loading} />} />
      <Panel title="Incoming requests">
        <div className="workspace-filter">
          <label>Status<select value={status} disabled={Boolean(updating)} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="open">Open</option><option value="resolved">Resolved</option></select></label>
          <label>Topic<select value={topic} disabled={Boolean(updating)} onChange={(event) => { setTopic(event.target.value); setPage(1); }}><option value="">All topics</option><option value="Partnership">Partnerships</option></select></label>
        </div>
        <Feedback loading={loading} error={error} onRetry={reload} empty={data?.length === 0 ? 'There are no ' + status + ' requests on this page.' : ''} />
        {data?.map((request) => (
          <article className="workspace-mail" key={request._id}>
            <span className="workspace-tag">{request.topic}</span><time dateTime={request.createdAt}>{formatDate(request.createdAt)}</time>
            <h3>{request.organization || request.name}</h3>
            <p className="workspace-text break-words">{request.organization && request.name + ' · '}{request.email}{request.phone && ' · ' + request.phone}{request.gpsLocation && ' · ' + request.gpsLocation}</p>
            {request.organizationWebsite && <a href={request.organizationWebsite} target="_blank" rel="noreferrer" className="my-1 inline-block break-all text-sm font-semibold text-farm-green underline">{request.organizationWebsite}</a>}
            {request.partnershipInterest && <p className="workspace-text font-semibold">{request.partnershipInterest}</p>}
            {request.partnershipAgreement && <p className="workspace-text">
              Signed by {request.partnershipAgreement.signerName} · Version {request.partnershipAgreement.version} · <time dateTime={request.partnershipAgreement.acceptedAt}>{formatDate(request.partnershipAgreement.acceptedAt)}</time>
            </p>}
            <p className="workspace-text whitespace-pre-wrap break-words">{request.message}</p>
            <div className="workspace-form-actions">
              <a className="workspace-button workspace-secondary" href={'mailto:' + encodeURIComponent(request.email)}>Reply by email</a>
              <button type="button" className="workspace-button workspace-secondary" disabled={Boolean(updating)} onClick={() => changeStatus(request._id)}>{updating === request._id ? 'Saving…' : status === 'open' ? 'Mark resolved' : 'Reopen'}</button>
            </div>
          </article>
        ))}
        <Pagination page={page} hasMore={hasMore} onChange={setPage} disabled={loading || Boolean(updating)} />
      </Panel>
    </div>
  );
}

function Overview() {
  const { data, loading, error, reload } = useWorkspaceData(adminAPI.getOverview);
  const summary = data?.summary;
  return (
    <div className="workspace-page" aria-busy={loading}>
      <OverviewBanner admin reload={reload} loading={loading} />
      <StatCards items={[
        { label: 'Registered farmers', value: summary?.users, Icon: FiUsers },
        { label: 'Crop checks', value: summary?.cropDetections, detail: summary && summary.recentCropDetections + ' in the past 30 days', Icon: FiCamera },
        { label: 'Soil checks', value: summary?.soilDetections, detail: summary && summary.recentSoilDetections + ' in the past 30 days', Icon: FiLayers },
        { label: 'Open support requests', value: summary?.openSupportRequests, Icon: FiInbox },
      ]} />
      <Panel title="Quick actions">
        <div className="admin-actions workspace-tiles">
          <Link className="workspace-card" to="/dashboard?view=farmers">
            <span className="workspace-tile-icon"><FiUsers aria-hidden="true" /></span>
            Farmer directory <FiArrowRight aria-hidden="true" />
          </Link>
          <Link className="workspace-card" to="/dashboard?view=messages">
            <span className="workspace-tile-icon"><FiMail aria-hidden="true" /></span>
            Publish announcement <FiArrowRight aria-hidden="true" />
          </Link>
          <Link className="workspace-card" to="/dashboard?view=support">
            <span className="workspace-tile-icon"><FiInbox aria-hidden="true" /></span>
            Support inbox <FiArrowRight aria-hidden="true" />
          </Link>
          <Link className="workspace-card" to="/dashboard?view=partners">
            <span className="workspace-tile-icon"><FiLink aria-hidden="true" /></span>
            Partner organizations <FiArrowRight aria-hidden="true" />
          </Link>
        </div>
      </Panel>
      <RegionalWeather compact />
      {data ? (
        <Panel title="Crop health" action={<Link className="workspace-button workspace-secondary" to="/dashboard?view=reports">Report analytics <FiArrowRight aria-hidden="true" /></Link>}>
          {summary.cropDetections ? (
            <dl className="admin-snapshot">
              <div><dt>High-severity crop checks</dt><dd>{summary.highCropRisk}</dd></div>
              <div><dt>Recent checks with medium or high severity</dt><dd>{data.yieldOutlook.issueRate}%</dd></div>
            </dl>
          ) : <Feedback empty="No crop checks have been recorded." />}
        </Panel>
      ) : <Feedback loading={loading} error={error} onRetry={reload} />}
    </div>
  );
}

export default function Dashboard() {
  const [params] = useSearchParams();
  const view = params.get('view');
  if (view === 'weather') return <RegionalWeather />;
  if (view === 'farmers') return <Directory />;
  if (view === 'messages') return <Announcements />;
  if (view === 'support') return <SupportInbox />;
  if (view === 'partners') return <PartnerOrganizations />;
  if (view === 'payments') return <PaymentReadiness />;
  if (view === 'reports') return <ReportAnalytics role="admin" />;
  return <Overview />;
}
