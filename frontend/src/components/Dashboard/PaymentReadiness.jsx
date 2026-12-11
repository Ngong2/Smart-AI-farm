import { Link } from 'react-router-dom';
import { adminAPI } from '../../services/api';
import { Feedback, PageHeading, Panel, RefreshButton, RowList } from './WorkspaceParts';
import { useWorkspaceData } from './workspaceData';

const modeLabel = { live: 'Live configured', sandbox: 'Sandbox configured', unconfigured: 'Setup needed' };

export default function PaymentReadiness() {
  const { data, loading, error, reload } = useWorkspaceData(adminAPI.getPaymentReadiness);
  const methods = data && [['mpesa', 'M-Pesa'], ['card', 'Debit or credit card']].map(([id, title]) => {
    const { gateway, available, sandbox, currency } = data.methods[id];
    return { id, title, text: gateway === 'flutterwave' ? 'Flutterwave · ' + currency : undefined, tag: available ? (sandbox ? 'Sandbox only' : 'Live configured') : 'Unavailable' };
  });
  const flutterwave = data?.providers.flutterwave;

  return (
    <div className="workspace-page">
      <PageHeading title="Payments" description="Check donation availability and review payment provider setup."
        action={<RefreshButton onClick={reload} disabled={loading} />} />
      <Feedback loading={loading} error={error} onRetry={reload} />
      {data && <>
        <Panel title="Donation checkout availability" action={<Link className="workspace-button workspace-secondary" to="/dashboard?view=support">Support inbox</Link>}>
          {data.paused && <p className="workspace-text" role="status">New payments are paused. Set <code>PAYMENTS_PAUSED</code> to <code>false</code> on the backend and restart to reopen checkout.</p>}
          <RowList rows={methods} />
          <p className="workspace-text mt-3">{data.liveOnly ? 'Production checkout accepts live providers only.' : 'This environment can show sandbox checkout.'} Confirm merchant activation in your provider dashboard.</p>
        </Panel>
        <Panel title="Flutterwave V3" action={<span className="workspace-tag">{modeLabel[flutterwave.mode]}</span>}>
          {flutterwave.missingSettings.length > 0 && <p className="workspace-text">Missing settings include {flutterwave.missingSettings.join(', ')}.</p>}
          {flutterwave.mode !== 'live' && <p className="workspace-text">For production, set the matching live V3 public and secret keys for your activated Flutterwave merchant account.</p>}
          <p className="workspace-text mt-2">Register <code className="break-all">{flutterwave.webhookPath}</code> on your public HTTPS backend in Flutterwave.</p>
          <p className="workspace-text mt-2">{flutterwave.webhookSecretPresent ? 'Webhook secret hash configured.' : 'Set FLUTTERWAVE_WEBHOOK_SECRET to the Secret Hash from your Flutterwave webhook settings.'}</p>
        </Panel>
      </>}
    </div>
  );
}
