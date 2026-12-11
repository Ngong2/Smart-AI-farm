import { useState } from 'react';
import { FiCamera, FiClipboard, FiLayers, FiRefreshCw } from 'react-icons/fi';
import { soilAPI } from '../../services/api';
import { ToolEmpty, ToolFacts, ToolHeader } from '../Dashboard/FarmerToolParts';
import ToolPhotoInput from '../Dashboard/ToolPhotoInput';
import { Panel } from '../Dashboard/WorkspaceParts';
import useToolPhoto from '../Dashboard/useToolPhoto';

const emptyDetails = { soilType: '', soilColor: '', crop: '' };
const recommendationFields = [
  ['Fertilizers', 'fertilizers'],
  ['Compost methods', 'compostMethods'],
  ['Crop rotation', 'cropRotation'],
  ['Water retention', 'waterRetention'],
  ['Improvement steps', 'improvementSteps'],
];

function SoilReport({ report, onReset, disabled }) {
  const measurements = [
    report.measuredPh != null ? ['Measured pH', report.measuredPh] : ['Soil pH', report.phLevel],
  ].filter(([, value]) => value != null && value !== '');

  return (
    <div className="farmer-tool-stack">
      {report.summary && (
        <section className="farmer-report-block">
          <h3>AI assessment</h3>
          <p>{report.summary}</p>
        </section>
      )}
      <section aria-labelledby="soil-findings-title" className="farmer-tool-stack">
        <h3 id="soil-findings-title" className="workspace-section-title !mb-0">Possible problems and recommendations</h3>
        {report.findings?.length ? (
          <ul className="farmer-tool-stack">
            {report.findings.map(({ issue, evidence, recommendation, verification }, index) => (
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
      {measurements.length > 0 && <ToolFacts items={measurements} />}
      <section className="farmer-report-block">
        <h3>Crop matching</h3>
        {report.cropMatches?.length ? (
          <>
            <p>Consider these crops and confirm the water and growing conditions each needs before planting.</p>
            <ul>{report.cropMatches.map(({ crop, reason }, index) => <li key={index}><strong>{crop}</strong> · {reason}</li>)}</ul>
          </>
        ) : <p>No crops were suggested for the soil details provided.</p>}
      </section>
      {report.nutrientDeficiency && (
        <section className="farmer-report-block">
          <h3>Nutrient guidance</h3>
          <p>{report.nutrientDeficiency}</p>
        </section>
      )}
      {recommendationFields.map(([label, field]) => {
        const value = report[field];
        const entries = Array.isArray(value) ? value.filter(Boolean) : value ? [value] : [];
        if (!entries.length) return null;
        return (
          <section className="farmer-report-block" key={field}>
            <h3>{label}</h3>
            <ul>{entries.map((entry, index) => <li key={index}>{entry}</li>)}</ul>
          </section>
        );
      })}
      <button type="button" className="workspace-button workspace-secondary" onClick={onReset} disabled={disabled}><FiRefreshCw aria-hidden="true" /> Start a new check</button>
    </div>
  );
}

export default function SoilAdvisory() {
  const [photo, choosePhoto] = useToolPhoto();
  const [details, setDetails] = useState(emptyDetails);
  const [profile, setProfile] = useState(null);
  const [report, setReport] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [reportError, setReportError] = useState('');
  const busy = analyzing || submitting;
  const canReport = Boolean(details.soilType.trim() || profile?.photoObservations?.length);

  function selectPhoto(file) {
    choosePhoto(file);
    setProfile(null);
    setPhotoError('');
  }

  function handleChange({ target: { name, value } }) {
    setDetails((previous) => ({ ...previous, [name]: value }));
    setReportError('');
  }

  async function analyzePhoto() {
    if (!photo || busy) return;
    setAnalyzing(true);
    setPhotoError('');
    setProfile(null);
    try {
      const response = await soilAPI.analyzeImage(photo.file);
      if (!response.success || !response.data) {
        setPhotoError(response.message || 'Could not analyze this photo. Try again or enter the soil details below.');
        return;
      }
      const detection = response.data;
      setProfile(detection);
      setDetails((previous) => ({
        ...previous,
        soilType: previous.soilType || (detection.soilType === 'unknown' ? '' : detection.soilType) || '',
        soilColor: previous.soilColor || detection.soilColor || '',
      }));
    } catch (error) {
      setPhotoError(error.response?.data?.message || 'Could not analyze this photo. Try again or enter the soil details below.');
    } finally {
      setAnalyzing(false);
    }
  }

  async function getAdvice(event) {
    event.preventDefault();
    if (busy || !canReport) return;
    setSubmitting(true);
    setReportError('');
    setReport(null);
    try {
      const response = await soilAPI.getAdvice({
        soilType: details.soilType.trim(),
        soilColor: details.soilColor.trim(),
        crop: details.crop.trim(),
        photoReportId: profile?.reportId,
      });
      if (response.success && response.data) setReport(response.data);
      else setReportError(response.message || 'Could not generate soil advice. Try again.');
    } catch (error) {
      setReportError(error.response?.data?.message || 'Could not generate soil advice. Try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    selectPhoto(null);
    setDetails(emptyDetails);
    setReport(null);
    setReportError('');
  }

  return (
    <div className="workspace-page">
      <ToolHeader
        title="Soil Health and Crop Matching"
        description="Use a soil photo or enter your soil type to get crop recommendations and soil care tips."
        image="/media/field-check.jpg"
      />
      <div className="farmer-tool-columns">
        <div className="farmer-tool-stack">
          <Panel title="Soil photo (optional)">
            <div className="farmer-tool-stack">
              <ToolPhotoInput subject="soil" photo={photo} onSelect={selectPhoto} disabled={busy} />
              {photoError && <p className="farmer-tool-error" role="alert">{photoError}</p>}
              {analyzing && <p className="workspace-text" role="status">Checking the photo for visible soil features…</p>}
              <button type="button" className="workspace-button workspace-secondary" disabled={!photo || busy} onClick={analyzePhoto}>
                <FiCamera aria-hidden="true" /> {analyzing ? 'Analyzing photo…' : 'Analyze soil photo'}
              </button>
              {profile && (
                <div className="farmer-tool-stack">
                  <section className="farmer-report-block">
                    <h3>Visible signs</h3>
                    {profile.photoObservations?.length ? (
                      <ul>{profile.photoObservations.map((observation, index) => <li key={index}>{observation}</li>)}</ul>
                    ) : <p>AI found no clear surface signs. Enter the soil type below to continue.</p>}
                  </section>
                  <p className="workspace-text" role="status">Photo checked. Review your field details and generate the AI soil report.</p>
                </div>
              )}
            </div>
          </Panel>
          <Panel title="Field details">
            <form className="workspace-form" onSubmit={getAdvice}>
              <label>Soil type<input name="soilType" value={details.soilType} onChange={handleChange} maxLength={60} disabled={busy} placeholder="e.g. Loam" /></label>
              <label>Soil color (optional)<input name="soilColor" value={details.soilColor} onChange={handleChange} maxLength={80} disabled={busy} placeholder="e.g. Dark brown" /></label>
              <label>Crop<input name="crop" value={details.crop} onChange={handleChange} maxLength={80} disabled={busy} placeholder="e.g. Maize" /></label>
              {reportError && <p className="farmer-tool-error" role="alert">{reportError}</p>}
              <button className="workspace-button" type="submit" disabled={!canReport || busy}>
                <FiClipboard aria-hidden="true" /> {submitting ? 'Preparing report…' : 'Get AI soil report'}
              </button>
            </form>
          </Panel>
        </div>
        <Panel title="Soil report">
          {report ? <SoilReport report={report} onReset={reset} disabled={busy} /> : (
            <ToolEmpty
              icon={FiLayers}
              loading={submitting}
              title={submitting ? 'Preparing your report' : 'No soil report yet'}
              description={submitting ? 'Recommendations will appear here once ready.' : 'Analyze a soil photo or enter a soil type to get a report.'}
            />
          )}
        </Panel>
      </div>
    </div>
  );
}
