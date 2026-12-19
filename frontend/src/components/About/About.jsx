import React from 'react';
import { Link } from 'react-router-dom';
import PageHero from '../Layout/PageHero';
import FarmPhoto from '../Layout/FarmPhoto';
import {
  FaArrowRight,
  FaChartLine,
  FaCheckCircle,
  FaCloudSunRain,
  FaHandshake,
  FaLeaf,
  FaMapMarkedAlt,
  FaMobileAlt,
  FaSeedling,
  FaShieldAlt,
  FaUsers,
} from 'react-icons/fa';

const heroImage =
  '/media/irrigated-field.jpg';

const fieldImage =
  '/media/crop-care.jpg';

const metrics = [
  ['Turkana', 'Our regional focus'],
  ['Field checks', 'Crop and soil guidance'],
  ['Weather', 'Forecasts and drought warnings'],
];

const values = [
  {
    icon: FaMobileAlt,
    title: 'Built for field use',
    text: 'Mobile tools help farmers check crops and soil, read advisories, and review their reports.',
  },
  {
    icon: FaCloudSunRain,
    title: 'Grounded in local conditions',
    text: 'Weather, soil, and crop recommendations are framed around practical decisions for Turkana dryland farming.',
  },
  {
    icon: FaUsers,
    title: 'Designed with communities',
    text: 'Smart Farm AI supports farmers, extension officers, groups, and local partners working toward better yields.',
  },
];

const process = [
  {
    icon: FaLeaf,
    title: 'Capture field data',
    text: 'Farmers submit crop images, soil information, crop choices, and location context.',
  },
  {
    icon: FaChartLine,
    title: 'Analyze with AI',
    text: 'The platform interprets disease signals, weather risk, soil needs, and farm history.',
  },
  {
    icon: FaCheckCircle,
    title: 'Recommend next steps',
    text: 'Farmers receive clear actions for treatment, irrigation, planting timing, and soil improvement.',
  },
];

const credibility = [
  { icon: FaShieldAlt, title: 'Responsible advice', text: 'AI recommendations are positioned as decision support, with expert review encouraged for severe cases.' },
  { icon: FaMapMarkedAlt, title: 'County focus', text: 'The platform is shaped around Turkana farmers and the realities of low-connectivity agricultural work.' },
  { icon: FaHandshake, title: 'Partner ready', text: 'Suitable for cooperatives, NGOs, extension teams, and institutions supporting farmer resilience.' },
];

const About = () => {
  return (
    <div className="bg-farm-page px-3 pb-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl overflow-hidden rounded-[28px] bg-farm-surface shadow-2xl shadow-green-950/10">
        <PageHero
          image={heroImage}
          label="About Smart Farm AI"
          title="Professional AI support for smarter agriculture"
          description="Smart Farm AI helps growers check for crop disease, read weather and drought updates, and match crops to their soil."
        >
          <Link to="/services" className="farm-cta">Explore services <FaArrowRight aria-hidden="true" /></Link>
          <Link to="/contact" className="farm-cta farm-cta-outline">Partner with us</Link>
        </PageHero>

        <section className="grid items-center gap-8 px-6 py-16 sm:px-10 lg:grid-cols-2 lg:px-14">
          <div>
            <span className="text-xs font-black uppercase text-farm-green">What changed</span>
            <h2 className="mt-3 text-3xl font-black leading-tight text-farm-ink sm:text-4xl">
              From guesswork to guided farm decisions.
            </h2>
            <p className="mt-4 text-base leading-7 text-stone-600">
              Many farmers make decisions with limited access to specialists, fragmented weather information, and late crop disease detection. Smart Farm AI brings those signals together so farmers can move faster, protect crops earlier, and plan with more confidence.
            </p>
            <dl className="mt-6 grid gap-3 sm:grid-cols-3">
              {metrics.map(([value, label]) => (
                <div key={label} className="rounded-md bg-farm-soft p-3">
                  <dt className="text-sm font-bold text-farm-ink">{value}</dt>
                  <dd className="mt-1 text-xs leading-5 text-farm-muted">{label}</dd>
                </div>
              ))}
            </dl>
          </div>
          <FarmPhoto src={fieldImage} alt="Growers checking healthy crops in a farm field" width="1240" height="698" loading="lazy" className="aspect-video w-full rounded-lg object-cover" />
        </section>

        <section className="grid gap-6 px-6 pb-16 sm:px-10 lg:grid-cols-3 lg:px-14">
          {values.map((item) => (
            <article key={item.title} className="rounded-lg border border-green-900/10 bg-white p-6 shadow-sm">
              <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-full bg-farm-accent text-farm-deep">
                {React.createElement(item.icon)}
              </div>
              <h2 className="text-xl font-black text-farm-ink">{item.title}</h2>
              <p className="mt-3 text-sm leading-6 text-stone-600">{item.text}</p>
            </article>
          ))}
        </section>

        <section className="bg-farm-soft px-6 py-16 sm:px-10 lg:px-14">
          <div className="mb-10 max-w-2xl">
            <span className="text-xs font-black uppercase text-farm-green">How it works</span>
            <h2 className="mt-3 text-3xl font-black leading-tight text-farm-ink sm:text-4xl">
              A practical workflow for every farm check.
            </h2>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {process.map((item, index) => (
              <article key={item.title} className="rounded-lg bg-white p-6">
                <div className="flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-farm-green text-white">
                    {React.createElement(item.icon)}
                  </div>
                  <span className="text-4xl font-black text-farm-green/70">0{index + 1}</span>
                </div>
                <h3 className="mt-8 text-xl font-black text-farm-ink">{item.title}</h3>
                <p className="mt-3 text-sm leading-6 text-stone-600">{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="grid gap-10 px-6 py-16 sm:px-10 lg:grid-cols-[0.9fr_1.1fr] lg:px-14">
          <div>
            <span className="text-xs font-black uppercase text-farm-green">Trust and delivery</span>
            <h2 className="mt-3 text-3xl font-black leading-tight text-farm-ink sm:text-4xl">
              Built for farmers, useful for organizations.
            </h2>
            <p className="mt-5 text-sm leading-6 text-stone-600">
              Smart Farm AI can support individual growers as well as agricultural programs that need clear farmer-facing digital advisory tools.
            </p>
          </div>
          <div className="grid gap-4">
            {credibility.map((item) => (
              <div key={item.title} className="flex gap-4 rounded-lg border border-green-900/10 bg-white p-5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-farm-accent text-farm-deep">
                  {React.createElement(item.icon)}
                </div>
                <div>
                  <h3 className="font-black text-farm-ink">{item.title}</h3>
                  <p className="mt-1 text-sm leading-6 text-stone-600">{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-farm-deep px-6 py-12 text-white sm:px-10 lg:px-14">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-3xl font-black">Ready to improve farm decisions?</h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-white/65">
                Explore the tools or contact the team to discuss farmer onboarding, partnerships, and support.
              </p>
            </div>
            <Link
              to="/contact"
              className="inline-flex w-fit items-center gap-3 rounded-full bg-farm-accent px-5 py-3 text-sm font-black text-farm-deep transition hover:bg-farm-accent-hover"
            >
              Contact us
              <FaArrowRight />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
};

export default About;
