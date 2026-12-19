import React from 'react';
import { Link } from 'react-router-dom';
import PageHero from '../Layout/PageHero';
import FarmPhoto from '../Layout/FarmPhoto';
import {
  FaArrowRight,
  FaCamera,
  FaChartLine,
  FaCheckCircle,
  FaCloudSunRain,
  FaFlask,
  FaMobileAlt,
  FaSeedling,
} from 'react-icons/fa';

const heroImage =
  '/media/field-hero.jpg';

const services = [
  {
    title: 'Crop Disease Detection',
    tag: 'AI vision',
    text: 'Scan an affected plant part to review possible disease, pest damage, or crop stress.',
    detail: 'See visible signs and practical advice for protecting your harvest.',
    icon: FaCamera,
    image: '/media/crop-diagnosis.jpg',
    path: '/services/crop-detection',
  },
  {
    title: 'Weather Advisory and Drought Warnings',
    tag: 'Forecasting',
    text: 'Plan planting, spraying, irrigation, and harvesting around local rainfall and heat conditions.',
    detail: 'Receive drought warnings from the Smart Farm AI team in your farmer inbox.',
    icon: FaCloudSunRain,
    image: '/media/weather-advisory.jpg',
    path: '/services/weather-advisory',
  },
  {
    title: 'Soil Health and Crop Matching',
    tag: 'Soil intelligence',
    text: 'Convert soil observations and reports into fertilizer, crop suitability, and improvement advice.',
    detail: 'Useful for improving productivity in dryland fields with limited inputs.',
    icon: FaFlask,
    image: '/media/soil-analysis.jpg',
    path: '/services/soil-analysis',
  },
];

const metrics = [
  ['Crops', 'Checks from field photos'],
  ['Weather', 'Hourly forecasts'],
  ['Soil', 'Photos or test results'],
];

const workflow = [
  { icon: FaMobileAlt, title: 'Submit farm data', text: 'Use a phone to upload crop photos, share your location, or enter soil observations.' },
  { icon: FaChartLine, title: 'Generate insight', text: 'Smart Farm AI analyzes the information against crop, soil, and weather intelligence.' },
  { icon: FaCheckCircle, title: 'Act with confidence', text: 'Farmers receive clear next steps for treatment, timing, and farm management.' },
];

const Services = () => {
  return (
    <div className="bg-farm-page px-3 pb-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl overflow-hidden rounded-[28px] bg-farm-surface shadow-2xl shadow-green-950/10">
        <PageHero
          image={heroImage}
          label="Professional services"
          title="Smart farm tools for every field decision"
          description="Check for crop disease, follow drought warnings, and match crops to your soil."
        >
          <Link to="/contact" className="farm-cta">Request support <FaArrowRight aria-hidden="true" /></Link>
        </PageHero>

        <dl className="grid gap-4 border-b border-farm-line bg-farm-soft px-6 py-5 sm:grid-cols-3 sm:px-10 lg:px-14">
          {metrics.map(([value, label]) => (
            <div key={label}>
              <dt className="font-bold text-farm-ink">{value}</dt>
              <dd className="mt-1 text-sm text-farm-muted">{label}</dd>
            </div>
          ))}
        </dl>

        <section className="px-6 py-16 sm:px-10 lg:px-14">
          <div className="mb-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <span className="text-xs font-black uppercase text-farm-green">Core services</span>
              <h2 className="mt-3 text-3xl font-black leading-tight text-farm-ink sm:text-4xl">
                Practical intelligence, organized by farm need.
              </h2>
            </div>
            <p className="max-w-xl text-sm leading-6 text-stone-600">
              Each service is designed to turn farmer input into clear recommendations that can be used immediately in the field.
            </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            {services.map((service) => (
              <article key={service.title} className="grid overflow-hidden rounded-lg border border-green-900/10 bg-white shadow-sm sm:grid-cols-[0.78fr_1fr] lg:grid-cols-1 lg:grid-rows-[auto_1fr]">
                <div className="relative min-h-48 lg:aspect-video lg:min-h-0">
                  <FarmPhoto src={service.image} loading="lazy" className="h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-green-950/85 via-green-950/15 to-transparent" />
                  <div className="absolute bottom-5 left-5 flex h-12 w-12 items-center justify-center rounded-full bg-farm-accent text-farm-deep">
                    {React.createElement(service.icon)}
                  </div>
                </div>
                <div className="flex flex-col p-6">
                  <span className="text-xs font-black uppercase text-farm-green">{service.tag}</span>
                  <h3 className="mt-2 text-2xl font-black text-farm-ink">{service.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-stone-600">{service.text}</p>
                  <p className="mt-4 rounded-lg bg-farm-soft p-4 text-sm font-semibold leading-6 text-farm-ink">{service.detail}</p>
                  <Link
                    to={service.path}
                    className="mt-auto inline-flex w-fit items-center gap-3 pt-6 text-sm font-black text-farm-green transition hover:text-farm-deep"
                  >
                    Explore tool
                    <FaArrowRight />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="grid gap-8 bg-farm-soft px-6 py-16 sm:px-10 lg:grid-cols-[0.85fr_1.15fr] lg:px-14">
          <div>
            <span className="text-xs font-black uppercase text-farm-green">Delivery model</span>
            <h2 className="mt-3 text-3xl font-black leading-tight text-farm-ink sm:text-4xl">
              From field signal to recommendation.
            </h2>
          </div>
          <div className="grid gap-4">
            {workflow.map((item, index) => (
              <div key={item.title} className="flex gap-4 rounded-lg bg-white p-5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-farm-green text-white">
                  {React.createElement(item.icon)}
                </div>
                <div>
                  <span className="text-xs font-black text-farm-green">STEP 0{index + 1}</span>
                  <h3 className="mt-1 font-black text-farm-ink">{item.title}</h3>
                  <p className="mt-1 text-sm leading-6 text-stone-600">{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-farm-deep px-6 py-12 text-white sm:px-10 lg:px-14">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-3xl font-black">Need a farm advisory setup?</h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-white/65">
                Contact Smart Farm AI for farmer onboarding, group support, extension programs, or service partnerships.
              </p>
            </div>
            <Link
              to="/contact"
              className="inline-flex w-fit items-center gap-3 rounded-full bg-farm-accent px-5 py-3 text-sm font-black text-farm-deep transition hover:bg-farm-accent-hover"
            >
              Contact team
              <FaArrowRight />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Services;
