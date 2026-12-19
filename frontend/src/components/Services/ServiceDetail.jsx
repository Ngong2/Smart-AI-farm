import { Link, useParams } from 'react-router-dom';
import FarmPhoto from '../Layout/FarmPhoto';
import { FiArrowLeft, FiArrowRight } from 'react-icons/fi';

const tools = {
  'crop-detection': {
    title: 'Crop disease detection', image: 'crop-diagnosis', path: '/crop/detect',
    description: 'Check a leaf, stem, fruit, root, or whole plant for visible problems and get advice on protecting your harvest.',
    steps: ['Take a well-lit photo of the affected area.', 'Choose the plant part if known and review the visible signs with your report.', 'Open crop history to compare this check with previous results.'],
  },
  'weather-advisory': {
    title: 'Weather advisory and drought warnings', image: 'weather-advisory', path: '/weather',
    description: 'Use hourly forecasts to plan field work and read drought warnings sent to your farmer inbox.',
    steps: ['Open the forecast in your farmer workspace.', 'Review the rainfall, wind, and temperature values.', 'Open the inbox to read drought warnings.'],
  },
  'soil-analysis': {
    title: 'Soil health and crop matching', image: 'soil-analysis', path: '/soil',
    description: 'Use a soil photo or enter your soil type to get crop recommendations and soil care tips.',
    steps: ['Analyze a soil photo or enter your soil type.', 'Review your soil report and suggested crops.'],
  },
};

export default function ServiceDetail() {
  const { serviceId } = useParams();
  const tool = Object.hasOwn(tools, serviceId) ? tools[serviceId] : null;
  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 md:grid-cols-2 md:px-9">
      <div>
        <Link to="/services" className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-farm-green-hover"><FiArrowLeft aria-hidden="true" /> Farm tools</Link>
        <h1 className="text-4xl font-bold tracking-tight text-farm-ink">{tool?.title || 'Service unavailable'}</h1>
        {tool ? (
          <>
            <p className="mt-4 text-base leading-7 text-farm-muted">{tool.description}</p>
            <ol className="my-6 list-decimal space-y-3 pl-5 text-farm-muted">{tool.steps.map((step) => <li key={step}>{step}</li>)}</ol>
            <Link to={tool.path} className="inline-flex items-center gap-2 rounded-md bg-farm-green px-4 py-3 text-sm font-semibold text-white">Open tool <FiArrowRight aria-hidden="true" /></Link>
          </>
        ) : <p className="mt-4 text-farm-muted">Browse the available farm tools to find what you need.</p>}
      </div>
      {tool && <FarmPhoto src={'/media/' + tool.image + '.jpg'} className="w-full self-center rounded-xl object-cover" />}
    </div>
  );
}
