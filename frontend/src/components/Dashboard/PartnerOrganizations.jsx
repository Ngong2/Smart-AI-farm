import { useState } from 'react';
import { FiPlus } from 'react-icons/fi';
import { partnerAPI } from '../../services/api';
import { Feedback, PageHeading, Panel, RefreshButton, RowList } from './WorkspaceParts';
import { useWorkspaceData } from './workspaceData';

function PublishPartner({ onPublished }) {
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  async function submit(event) {
    event.preventDefault();
    if (submitting) return;
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setSubmitting(true);
    setFeedback(null);
    try {
      const { data: partner } = await partnerAPI.publish(fields);
      form.reset();
      setFeedback({ success: true, message: `${partner.name} is now published on Partnerships.` });
      onPublished();
    } catch (error) {
      setFeedback({ success: false, message: error.response?.data?.message || 'Could not publish the organization. Try again.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} aria-busy={submitting}>
      <fieldset disabled={submitting} className="workspace-form">
        <label>Organization name<input name="name" autoComplete="organization" maxLength={120} required /></label>
        <label>Description<textarea name="description" rows={4} maxLength={1000} required /></label>
        <label>Tagline (optional)<input name="tagline" maxLength={120} /></label>
        <label>Website (optional)<input name="website" type="url" maxLength={2048} placeholder="https://example.org" /></label>
        <label>Logo URL or media path (optional)
          <input name="logo" maxLength={2048} placeholder="/media/organization-logo.png" aria-describedby="partner-logo-help" />
          <span id="partner-logo-help" className="text-xs font-normal text-farm-muted">Use an HTTPS image URL or a file already in the site’s media folder.</span>
        </label>
        {feedback && <p role={feedback.success ? 'status' : 'alert'} className={feedback.success ? 'text-farm-green' : 'text-red-800'}>{feedback.message}</p>}
        <button type="submit" className="workspace-button" disabled={submitting}>
          <FiPlus aria-hidden="true" /> {submitting ? 'Publishing…' : 'Publish organization'}
        </button>
      </fieldset>
    </form>
  );
}

export default function PartnerOrganizations() {
  const { data, loading, error, reload } = useWorkspaceData(partnerAPI.list);
  const rows = data?.map((partner) => ({ id: partner.id, title: partner.name, text: partner.domain || partner.tagline })) || [];

  return (
    <div className="workspace-page">
      <PageHeading title="Partner organizations" description="Publish organizations on the public Partnerships page."
        action={<RefreshButton onClick={reload} disabled={loading} />} />
      <div className="workspace-columns">
        <Panel title="Add an organization"><PublishPartner onPublished={reload} /></Panel>
        <Panel title="Published organizations">
          <Feedback loading={loading} error={error} onRetry={reload} />
          {data && <RowList rows={rows} empty="No partner organizations have been published." />}
        </Panel>
      </div>
    </div>
  );
}
