import { ToolFacts } from '../Dashboard/FarmerToolParts';
import { Feedback } from '../Dashboard/WorkspaceParts';
import cropFinding, { cropIssueTypes, cropParts } from './cropFinding';

const reportTime = new Intl.DateTimeFormat('en-KE', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Africa/Nairobi',
});

export default function CropReport({ report }) {
  const finding = cropFinding(report);
  const recommendation = report.recommendation;
  const date = new Date(report.createdAt);
  const guidance = [
    ['Recommended action', recommendation?.treatment],
    ['Prevention', recommendation?.prevention],
    ['Organic options', recommendation?.organicMethods],
    ['Protect your harvest', recommendation?.yieldProtection],
  ].filter(([, copy]) => copy);
  const facts = [
    ['Crop', report.cropType || 'Unknown crop'],
    ['Plant part', cropParts[report.plantPart]],
    ['Finding type', report.issueType === 'disease' ? cropIssueTypes.disease : null],
    ['Visible severity', finding.status === 'issue' ? report.severity : null],
    ['Confidence', Number.isFinite(report.confidence) ? report.confidence + '%' : null],
    ['Checked on', report.createdAt && Number.isFinite(+date) ? reportTime.format(date) : null],
  ].filter(([, value]) => value);

  return (
    <div className="farmer-tool-stack">
      <div className="farmer-crop-finding" data-status={finding.status}>
        <p>Finding</p>
        <strong>{finding.label}</strong>
      </div>
      <ToolFacts items={facts} />
      {report.observations && (
        <section className="farmer-report-block">
          <h3>Visible signs</h3>
          <p>{report.observations}</p>
        </section>
      )}
      {guidance.length ? guidance.map(([title, copy]) => (
        <section className="farmer-report-block" key={title}>
          <h3>{title}</h3>
          <p>{copy}</p>
        </section>
      )) : <Feedback empty="This check has no recorded recommendations." />}
    </div>
  );
}
