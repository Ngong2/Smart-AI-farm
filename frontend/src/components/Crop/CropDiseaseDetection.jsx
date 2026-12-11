import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiActivity, FiCamera, FiClipboard, FiRefreshCw, FiSearch } from 'react-icons/fi';
import { cropAPI } from '../../services/api';
import { ToolEmpty, ToolHeader } from '../Dashboard/FarmerToolParts';
import ToolPhotoInput from '../Dashboard/ToolPhotoInput';
import { Panel } from '../Dashboard/WorkspaceParts';
import useToolPhoto from '../Dashboard/useToolPhoto';
import CropReport from './CropReport';
import { cropParts } from './cropFinding';

const cropOptions = ['Maize', 'Sorghum', 'Beans', 'Tomato', 'Potato', 'Onion', 'Cabbage', 'Kale', 'Spinach', 'Vegetables'];

export default function CropDiseaseDetection() {
  const [photo, choosePhoto] = useToolPhoto();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [cropType, setCropType] = useState('');
  const [plantPart, setPlantPart] = useState('');

  function selectPhoto(file) {
    choosePhoto(file);
    setResult(null);
    setError('');
  }

  async function analyze() {
    if (!photo || loading) return;

    const fields = new FormData();
    fields.append('image', photo.file);
    if (cropType) fields.append('cropType', cropType);
    if (plantPart) fields.append('plantPart', plantPart);
    setLoading(true);
    setError('');
    setResult(null);

    try {
      const response = await cropAPI.analyze(fields);
      if (response.success && response.data) setResult(response.data);
      else setError(response.message || 'Could not analyze this photo. Try again.');
    } catch (error) {
      setError(error.response?.data?.message || 'Could not analyze this photo. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="workspace-page">
      <ToolHeader
        title="Crop Disease Detection"
        description="Scan a plant part for visible crop problems and get practical advice to protect your harvest."
        image="/media/crop-care.jpg"
        action={<Link to="/crop/history" className="workspace-button workspace-warm"><FiActivity aria-hidden="true" /> Crop history</Link>}
      />
      <div className="farmer-tool-columns">
        <Panel title="Crop photo">
          <div className="farmer-tool-stack">
            <p className="workspace-text">Photograph the affected part in daylight. Keep the symptoms in focus and include some healthy tissue for comparison.</p>
            <div className="workspace-filter">
              <label>Crop
                <select value={cropType} disabled={loading} onChange={(event) => setCropType(event.target.value)}>
                  <option value="">Auto-detect crop</option>
                  {cropOptions.map((crop) => <option key={crop} value={crop.toLowerCase()}>{crop}</option>)}
                </select>
              </label>
              <label>Plant part
                <select value={plantPart} disabled={loading} onChange={(event) => setPlantPart(event.target.value)}>
                  <option value="">Auto-detect plant part</option>
                  {Object.entries(cropParts).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            </div>
            <ToolPhotoInput subject="crop" photo={photo} onSelect={selectPhoto} disabled={loading} />
            {error && <p className="farmer-tool-error" role="alert">{error}</p>}
            <button type="button" className="workspace-button" disabled={!photo || loading} onClick={analyze}>
              <FiSearch aria-hidden="true" /> {loading ? 'Checking photo…' : 'Analyze photo'}
            </button>
          </div>
        </Panel>
        <Panel title="Crop report" action={result && (
          <button className="workspace-button workspace-secondary" type="button" onClick={() => selectPhoto(null)}>
            <FiRefreshCw aria-hidden="true" /> New scan
          </button>
        )}>
          {result ? <CropReport report={result} /> : (
            <ToolEmpty
              icon={loading ? FiClipboard : FiCamera}
              loading={loading}
              title={loading ? 'Checking your photo' : 'No crop report yet'}
              description={loading ? 'Your findings and recommendations will appear here.' : 'Add a photo and select Analyze photo to see your report.'}
            />
          )}
        </Panel>
      </div>
    </div>
  );
}
