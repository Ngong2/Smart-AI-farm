import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { FiArrowDown, FiArrowUpRight, FiCheckCircle, FiChevronDown, FiCompass, FiMail, FiMapPin, FiSend } from 'react-icons/fi';
import { contactAPI } from '../../services/api';
import { FARMER_DONATE_PATH, FARMER_PARTNERSHIPS_PATH, PARTNERSHIPS_PATH, getStoredUser } from '../../services/session';
import { WORK_EMAIL } from '../../utils/constants';
import PageHero from '../Layout/PageHero';
import { PageHeading } from '../Dashboard/WorkspaceParts';

const office = 'Kakuma, Turkana County, Kenya';
const officeQuery = encodeURIComponent(office);
const emptyForm = { name: '', email: '', phone: '', gpsLocation: '', topic: 'General support', message: '' };
const topics = ['General support', 'Farmer onboarding', 'Technical issue'];
const fieldClass = 'min-h-11 w-full rounded-md border border-farm-line bg-white px-3 py-2.5 text-sm font-normal text-farm-ink placeholder:text-farm-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-farm-focus';

function InputField({ label, optional, ...props }) {
  return (
    <label className="grid content-start gap-1.5 text-sm font-semibold">
      <span>{label}{optional && <span className="ml-1 font-normal text-farm-muted">(optional)</span>}</span>
      <input {...props} className={fieldClass} />
    </label>
  );
}

export default function Contact({ workspace = false }) {
  const [params] = useSearchParams();
  const { hash } = useLocation();
  const formRef = useRef(null);
  const plan = params.get('plan');
  const reference = /^(?:SF(?:[0-9a-f]{10}|[0-9a-f]{24})|SD[0-9a-f]{24})$/i.test(params.get('payment') || '') ? params.get('payment') : '';
  const paymentTopic = reference || params.get('topic') === 'payment';
  const partnershipPath = (workspace ? FARMER_PARTNERSHIPS_PATH : PARTNERSHIPS_PATH) + '#partnership-form';
  const availableTopics = workspace || paymentTopic ? [...topics, 'Payment support'] : topics;
  const [formData, setFormData] = useState(() => {
    const profile = workspace ? getStoredUser() : null;
    return {
      ...emptyForm,
      name: typeof profile?.name === 'string' ? profile.name : '',
      email: typeof profile?.email === 'string' ? profile.email : '',
      topic: paymentTopic ? 'Payment support' : emptyForm.topic,
      message: reference
        ? 'I need help with payment ' + reference + '.'
        : ['Basic', 'Standard', 'Premium'].includes(plan) ? 'I’d like to learn more about the ' + plan + ' plan.' : '',
    };
  });
  const [gettingLocation, setGettingLocation] = useState(false);
  const [locationMessage, setLocationMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (hash === '#contact-form') formRef.current?.scrollIntoView();
  }, [hash]);

  const handleChange = ({ target: { name, value } }) => {
    setFormData((previous) => ({ ...previous, [name]: value }));
    setFeedback(null);
    if (name === 'gpsLocation') setLocationMessage('');
  };

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting || gettingLocation) return;

    const details = Object.fromEntries(Object.entries(formData).map(([key, value]) => [key, value.trim()]));
    if (!details.name || !details.message) {
      setFeedback({ type: 'error', text: 'Enter your name and a message before sending.' });
      return;
    }

    setFeedback(null);
    setSubmitting(true);
    try {
      const response = await contactAPI.submit(details);
      setFormData((previous) => workspace
        ? { ...emptyForm, name: previous.name, email: previous.email, topic: previous.topic }
        : emptyForm);
      setLocationMessage('');
      setFeedback({ type: 'success', text: response.message });
    } catch (error) {
      setFeedback({ type: 'error', text: error.response?.data?.message || 'Could not send your request. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  }

  function handleUseGps() {
    if (!navigator.geolocation) {
      setLocationMessage('Location access is unavailable in this browser. You can enter coordinates manually.');
      return;
    }

    setLocationMessage('');
    setGettingLocation(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setFormData((previous) => ({
          ...previous,
          gpsLocation: coords.latitude.toFixed(6) + ', ' + coords.longitude.toFixed(6),
        }));
        setLocationMessage('Coordinates added to your message.');
        setGettingLocation(false);
      },
      () => {
        setLocationMessage('Could not get your location. You can enter coordinates manually or leave this field blank.');
        setGettingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  if (!paymentTopic && params.get('topic') === 'partnership') return <Navigate to={partnershipPath} replace />;

  return (
    <div className={workspace ? 'workspace-page' : 'bg-farm-page px-3 pb-12 sm:px-6 lg:px-8'}>
      <div className={workspace ? 'min-w-0' : 'mx-auto max-w-7xl'}>
        {workspace ? (
          <PageHeading title="Support" description="Send the Smart Farm AI team a payment or account question."
            action={<Link to={FARMER_DONATE_PATH} className="workspace-button workspace-secondary">Back to donations</Link>} />
        ) : (
          <PageHero
            className="rounded-2xl"
            image="/media/field-team.jpg"
            title="Contact Smart Farm AI"
            description="Ask about a farm tool, get help with your account, or discuss working with our team."
          >
            <a href="#contact-form" className="farm-cta">Write to us <FiArrowDown aria-hidden="true" /></a>
          </PageHero>
        )}

        <div className={workspace ? 'mt-5 max-w-3xl' : 'mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]'}>
          <form
            id="contact-form"
            ref={formRef}
            aria-labelledby="contact-form-title"
            aria-busy={submitting}
            onSubmit={handleSubmit}
            className="min-w-0 scroll-mt-24 rounded-xl border border-farm-line bg-white p-5 text-farm-ink sm:p-8"
          >
            <h2 id="contact-form-title" className="text-2xl font-bold tracking-tight sm:text-3xl">Send a message</h2>
            <p className="mt-2 text-sm leading-6 text-farm-muted">Use an email address where our team can reply.</p>
            <Link to={partnershipPath} className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-farm-green underline">
              Partnership inquiry <FiArrowUpRight aria-hidden="true" />
            </Link>
            {workspace && <a href={'mailto:' + WORK_EMAIL} className="mt-2 inline-flex items-center gap-2 break-all text-sm font-semibold text-farm-green underline">
              <FiMail className="shrink-0" aria-hidden="true" /> {WORK_EMAIL}
            </a>}

            <fieldset disabled={submitting} className="mt-6 grid min-w-0 gap-4 sm:grid-cols-2">
              <InputField label="Full name" name="name" autoComplete="name" maxLength={100} value={formData.name} onChange={handleChange} required />
              <InputField label="Email address" type="email" name="email" autoComplete="email" maxLength={254} value={formData.email} onChange={handleChange} required />
              <label className="grid gap-1.5 text-sm font-semibold">
                Topic
                <select name="topic" value={formData.topic} onChange={handleChange} className={fieldClass}>
                  {availableTopics.map((topic) => <option key={topic}>{topic}</option>)}
                </select>
              </label>
              <InputField label="Phone" type="tel" name="phone" autoComplete="tel" optional maxLength={40} value={formData.phone} onChange={handleChange} />
              <label className="grid gap-1.5 text-sm font-semibold sm:col-span-2">
                Message
                <textarea name="message" value={formData.message} onChange={handleChange} required maxLength={2000} rows={5} className={fieldClass + ' resize-y'} placeholder="Tell us what you need help with" />
              </label>

              <details className="group rounded-md border border-farm-line bg-farm-surface px-3 sm:col-span-2">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                  <span className="inline-flex items-center gap-2"><FiMapPin aria-hidden="true" /> Add farm location <span className="font-normal text-farm-muted">(optional)</span></span>
                  <FiChevronDown className="shrink-0 group-open:rotate-180" aria-hidden="true" />
                </summary>
                <div className="grid gap-2 pb-3">
                  <InputField label="GPS coordinates" name="gpsLocation" maxLength={80} value={formData.gpsLocation} onChange={handleChange} placeholder="Latitude, longitude" />
                  <button type="button" onClick={handleUseGps} disabled={gettingLocation} className="inline-flex min-h-10 w-fit items-center gap-2 rounded-md border border-farm-line bg-white px-3 py-2 text-sm font-semibold hover:bg-farm-soft disabled:opacity-60">
                    <FiCompass aria-hidden="true" /> {gettingLocation ? 'Getting location…' : 'Use my location'}
                  </button>
                  {locationMessage && <p role="status" className="text-sm leading-5 text-farm-muted">{locationMessage}</p>}
                </div>
              </details>

              {feedback && (
                <div
                  role={feedback.type === 'success' ? 'status' : 'alert'}
                  className={'flex items-start gap-2 rounded-md border px-3 py-2.5 text-sm sm:col-span-2 ' + (feedback.type === 'success' ? 'border-farm-line bg-farm-soft text-farm-forest' : 'border-[#edcec7] bg-[#fff5f2] text-[#822f27]')}
                >
                  {feedback.type === 'success' && <FiCheckCircle className="mt-0.5 shrink-0" aria-hidden="true" />}
                  {feedback.text}
                </div>
              )}

              <button type="submit" disabled={gettingLocation} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-farm-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-farm-green-hover disabled:opacity-60 sm:col-span-2 sm:justify-self-start">
                <FiSend aria-hidden="true" /> {submitting ? 'Sending…' : 'Send message'}
              </button>
            </fieldset>
          </form>

          {!workspace && <aside className="grid gap-4 text-farm-ink" aria-label="Contact details">
            <section className="rounded-xl border border-farm-line bg-farm-soft p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-md bg-white"><FiMail aria-hidden="true" /></span>
                <div className="min-w-0">
                  <h2 className="font-bold">Email us</h2>
                  <a href={'mailto:' + WORK_EMAIL} className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold break-all text-farm-green underline underline-offset-4">{WORK_EMAIL} <FiArrowUpRight className="shrink-0" aria-hidden="true" /></a>
                </div>
              </div>
            </section>

            <section id="contact-location" className="overflow-hidden rounded-xl border border-farm-line bg-white">
              <div className="p-5 sm:p-6">
                <h2 className="flex items-center gap-2 font-bold"><FiMapPin aria-hidden="true" /> Where we’re based</h2>
                <address className="mt-2 text-sm leading-6 text-farm-muted not-italic">{office}</address>
                <a href={'https://www.google.com/maps?q=' + officeQuery} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-farm-green underline underline-offset-4">Open in Google Maps <FiArrowUpRight aria-hidden="true" /></a>
              </div>
              <iframe
                title="Smart Farm AI office in Kakuma"
                src={'https://maps.google.com/maps?q=' + officeQuery + '&z=13&output=embed'}
                className="h-60 w-full border-t border-farm-line bg-farm-soft"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </section>
          </aside>}
        </div>
      </div>
    </div>
  );
}
