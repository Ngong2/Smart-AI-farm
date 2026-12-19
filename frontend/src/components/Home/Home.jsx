import { createElement } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowDownRight, FiArrowRight, FiCamera, FiChevronDown, FiCloudRain, FiCpu, FiLayers } from 'react-icons/fi';
import { getStoredUser } from '../../services/session';
import FarmPhoto from '../Layout/FarmPhoto';
import './home.css';

const tools = [
  ['Crop disease detection', 'Scan leaves, stems, fruit, or roots for visible crop problems and advice to protect your harvest.', 'crop-disease-detection', FiCamera, '/crop/detect'],
  ['Weather advisory and drought warnings', 'Check the forecast and see drought warnings in your farmer inbox.', 'weather-advisory-and-warnings', FiCloudRain, '/weather'],
  ['Soil health and crop matching', 'Use soil observations and test results to find crops that may suit your field.', 'soil-health', FiLayers, '/soil'],
];
const questions = [
  ['What do I need to get started?', 'Create an account with your farm location and take a clear photo of the affected plant part.'],
  ['Can I use Smart Farm AI on a phone?', 'Yes. Open Smart Farm AI in your mobile browser to submit checks, review forecasts, and read warnings.'],
  ['What should I do after a crop check?', 'Review the suggested steps and compare them with what you see in the field. If damage is spreading or treatment is uncertain, ask a local extension officer to confirm the diagnosis.'],
];

export default function Home() {
  const signedIn = Boolean(localStorage.getItem('token'));
  const workspace = getStoredUser()?.role === 'admin' ? '/dashboard' : '/farmer-dashboard';

  return (
    <div className="farm-home">
      <section className="photo-hero farm-hero" aria-labelledby="home-title">
        <FarmPhoto className="photo-hero-image farm-hero-image" src="/media/field-hero.jpg" fetchPriority="high" width="1440" height="810" />
        <div className="farm-container farm-hero-inner">
          <div className="farm-hero-copy">
            <p className="farm-eyebrow"><FiCpu aria-hidden="true" /> AI-powered tools for growers</p>
            <h1 id="home-title">Grow with<br /> <em>confidence.</em></h1>
            <p>Check your crops, understand your soil, and plan around the weather.</p>
            <div className="farm-hero-actions">
              <Link className="farm-cta" to={signedIn ? workspace : '/register'}>{signedIn ? 'Open workspace' : 'Create an account'} <FiArrowRight aria-hidden="true" /></Link>
              <a className="farm-cta farm-cta-outline" href="#farm-tools">Explore farm tools <FiArrowDownRight aria-hidden="true" /></a>
            </div>
          </div>
        </div>
      </section>
      <section id="farm-tools" className="farm-container farm-tools" aria-labelledby="farm-tools-title">
        <div className="farm-section-head">
          <h2 id="farm-tools-title">Your farm tools.</h2>
          <Link className="farm-text-link" to="/services">See all services <FiArrowRight aria-hidden="true" /></Link>
        </div>
        <div className="farm-tool-grid">
          {tools.map(([title, description, image, Icon, to]) => (
            <Link to={to} className="farm-tool" key={title}>
              <FarmPhoto src={'/media/' + image + '.jpg'} width="1240" height="698" loading="lazy" />
              <div className="farm-tool-copy">
                <span className="farm-tool-icon">{createElement(Icon, { 'aria-hidden': true })}</span>
                <h3>{title}</h3><p>{description}</p>
                <FiArrowRight className="farm-tool-arrow" aria-hidden="true" />
              </div>
            </Link>
          ))}
        </div>
      </section>
      <section className="farm-container farm-story" aria-labelledby="farm-story-title">
        <FarmPhoto src="/media/farmers-market.jpg" alt="Growers tending vegetables in a field" width="1240" height="698" loading="lazy" />
        <div>
          <p className="farm-eyebrow">For dryland farming</p>
          <h2 id="farm-story-title">Make the most of your water and time.</h2>
          <p>Check the forecast before irrigating, catch signs of crop disease, and choose crops suited to your soil.</p>
          <Link className="farm-text-link" to="/about">About Smart Farm AI <FiArrowRight aria-hidden="true" /></Link>
        </div>
      </section>
      <section className="farm-container farm-faq" aria-labelledby="farm-faq-title">
        <div><h2 id="farm-faq-title">Common questions.</h2><Link className="farm-text-link" to="/contact">Contact our team <FiArrowRight aria-hidden="true" /></Link></div>
        <div>
          {questions.map(([question, answer]) => (
            <details key={question}><summary>{question} <FiChevronDown aria-hidden="true" /></summary><p>{answer}</p></details>
          ))}
        </div>
      </section>
    </div>
  );
}
