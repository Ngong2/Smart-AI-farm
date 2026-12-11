import { useId } from 'react';
import { ToolFacts } from '../Dashboard/FarmerToolParts';

const recommendationFields = [
  ['Fertilizers', 'fertilizers'],
  ['Compost methods', 'compostMethods'],
  ['Crop rotation', 'cropRotation'],
  ['Water retention', 'waterRetention'],
  ['Improvement steps', 'improvementSteps'],
];

export default function SoilReport({ report }) {
  const findingsTitle = useId();
  const { summary, findings, nutrientDeficiency, phLevel, photoObservations, fertility, organicMatter } = report.analysis ?? report;
  const suggestions = report.suggestions ?? report;
  const { cropMatches } = suggestions;
  const measurements = [
    report.measuredPh != null ? ['Measured pH', report.measuredPh] : ['Soil pH', phLevel],
    ['Fertility', fertility],
    ['Organic matter', organicMatter],
  ].filter(([, value]) => value != null && value !== '');
  const recommendationLists = recommendationFields.map(([label, field]) => {
    const value = suggestions[field];
    return { label, entries: Array.isArray(value) ? value.filter(Boolean) : value ? [value] : [] };
  }).filter(({ entries }) => entries.length > 0);
  const hasAssessment = Boolean(summary || findings?.length || cropMatches?.length || nutrientDeficiency || recommendationLists.length || measurements.length);

  if (!hasAssessment && !photoObservations?.length) {
    return <p className="workspace-text">No additional observations were saved for this soil check.</p>;
  }

  return (
    <div className="farmer-tool-stack">
      {photoObservations?.length > 0 && (
        <section className="farmer-report-block">
          <h3>Photo observations</h3>
          <ul>{photoObservations.map((observation, index) => <li key={index}>{observation}</li>)}</ul>
        </section>
      )}
      {summary && (
        <section className="farmer-report-block">
          <h3>AI assessment</h3>
          <p>{summary}</p>
        </section>
      )}
      {hasAssessment && (
        <section aria-labelledby={findingsTitle} className="farmer-tool-stack">
          <h3 id={findingsTitle} className="workspace-section-title !mb-0">Possible problems and recommendations</h3>
          {findings?.length ? (
            <ul className="farmer-tool-stack">
              {findings.map(({ issue, evidence, recommendation, verification }, index) => (
                <li key={index} className="farmer-report-block soil-finding">
                  <h4>{issue}</h4>
                  <p>{evidence}</p>
                  <dl>
                    <div><dt>What to do</dt><dd>{recommendation}</dd></div>
                    <div><dt>How to check</dt><dd>{verification}</dd></div>
                  </dl>
                </li>
              ))}
            </ul>
          ) : <p className="workspace-text">The available observations did not point to a specific problem.</p>}
        </section>
      )}
      {measurements.length > 0 && <ToolFacts items={measurements} />}
      {hasAssessment && (
        <section className="farmer-report-block">
          <h3>Crop matching</h3>
          {cropMatches?.length ? (
            <>
              <p>Consider these crops and confirm the water and growing conditions each needs before planting.</p>
              <ul>{cropMatches.map(({ crop, reason }, index) => <li key={index}><strong>{crop}</strong> · {reason}</li>)}</ul>
            </>
          ) : <p>No crops were suggested for the soil details provided.</p>}
        </section>
      )}
      {nutrientDeficiency && (
        <section className="farmer-report-block">
          <h3>Nutrient guidance</h3>
          <p>{nutrientDeficiency}</p>
        </section>
      )}
      {recommendationLists.map(({ label, entries }) => (
        <section className="farmer-report-block" key={label}>
          <h3>{label}</h3>
          <ul>{entries.map((entry, index) => <li key={index}>{entry}</li>)}</ul>
        </section>
      ))}
    </div>
  );
}
