import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { FiArrowDown, FiArrowRight, FiArrowUpRight, FiCheckCircle, FiMail, FiSend, FiUsers } from 'react-icons/fi';
import { contactAPI, partnerAPI } from '../../services/api';
import { getStoredUser } from '../../services/session';
import { WORK_EMAIL } from '../../utils/constants';
import { Feedback, PageHeading } from '../Dashboard/WorkspaceParts';
import { useWorkspaceData } from '../Dashboard/workspaceData';
import PageHero from '../Layout/PageHero';

const interests = ['Farmer training', 'Community outreach', 'Research and evaluation', 'Technology and innovation', 'Funding and sponsorship', 'Other'];
const field = 'min-h-11 w-full rounded-md border border-farm-line bg-white px-3 py-2.5 text-sm font-normal text-farm-ink placeholder:text-farm-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-farm-focus';
const label = 'grid content-start gap-1.5 text-sm font-semibold text-farm-ink';

function PartnerCard({ partner }) {
  const [logoFailed, setLogoFailed] = useState(false);
  return (
    <article className="flex min-w-0 flex-col rounded-xl border border-farm-line bg-white p-5 sm:p-6">
      <div className="mb-5 flex min-h-28 items-center justify-center rounded-lg border border-farm-line bg-farm-page p-2">
        {partner.logo && !logoFailed ? (
          <img src={partner.logo} alt={partner.name + ' logo'} width="176" height="96" loading="lazy" onError={() => setLogoFailed(true)}
            className={'h-24 w-44 max-w-full rounded-md ' + (partner.logoFit === 'cover' ? 'object-cover' : 'object-contain')} />
        ) : <FiUsers size={30} className="text-farm-green" aria-hidden="true" />}
      </div>
      <h3 className="text-lg font-bold tracking-tight text-farm-ink">{partner.name}</h3>
      {partner.tagline && <p className="mt-1 text-sm font-semibold text-farm-green">{partner.tagline}</p>}
      <p className="mt-3 flex-1 text-sm leading-6 text-farm-muted">{partner.description}</p>
      {partner.website && <a className="mt-4 inline-flex min-h-10 max-w-full w-fit items-center gap-2 break-all text-sm font-semibold text-farm-green underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2"
        href={partner.website} target="_blank" rel="noreferrer">
        {partner.domain} <FiArrowUpRight aria-hidden="true" />
      </a>}
    </article>
  );
}

const submitButton = 'inline-flex min-h-11 w-fit items-center justify-center gap-2 rounded-md bg-farm-green px-4 py-2.5 text-sm font-bold text-white hover:bg-farm-green-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-farm-focus disabled:opacity-55';

function TermsDocument({ terms }) {
  return (
    <article aria-labelledby="partnership-document-title" className="overflow-hidden rounded-lg border border-farm-line bg-white">
      <header className="border-b border-farm-line bg-farm-page px-3 py-2.5">
        <h3 id="partnership-document-title" className="text-sm font-bold text-farm-ink">{terms.title}</h3>
      </header>
      <div role="region" aria-label="Agreement sections" tabIndex={0}
        className="max-h-44 overflow-y-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-farm-focus sm:max-h-48">
        <ol className="list-decimal space-y-2.5 py-3 pl-7 pr-3 text-sm leading-5 marker:font-bold marker:text-farm-green">
          {terms.sections.map(({ title, text }) => <li key={title} className="pl-1">
            <h4 className="font-semibold text-farm-ink">{title}</h4>
            <p className="mt-0.5 text-farm-muted">{text}</p>
          </li>)}
        </ol>
      </div>
    </article>
  );
}

function PartnershipForm({ profile }) {
  const { hash } = useLocation();
  const sectionRef = useRef(null);
  const headingRef = useRef(null);
  const { data: terms, loading, error, reload } = useWorkspaceData(contactAPI.getPartnershipTerms);
  const emptyDraft = { organization: '', organizationWebsite: '', email: profile?.email || '', partnershipInterest: '', message: '' };
  const [draft, setDraft] = useState(emptyDraft);
  const [signature, setSignature] = useState('');
  const [checked, setChecked] = useState(false);
  const [agreement, setAgreement] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const signed = Boolean(agreement && agreement.version === terms?.version);

  useEffect(() => {
    if (hash === '#partnership-form') sectionRef.current?.scrollIntoView({ block: 'start' });
  }, [hash]);

  useEffect(() => {
    if (signed) {
      sectionRef.current?.scrollIntoView({ block: 'start' });
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [signed]);

  function signTerms(event) {
    event.preventDefault();
    const signerName = signature.trim().replace(/\s+/g, ' ');
    if (!checked || !signerName || !terms) return;
    setFeedback(null);
    setAgreement({ version: terms.version, accepted: true, signerName });
  }

  function reviewTerms() {
    setAgreement(null);
    setChecked(false);
    setFeedback(null);
    sectionRef.current?.scrollIntoView({ block: 'start' });
  }

  function changeDraft(event) {
    const { name, value } = event.target;
    setDraft((current) => ({ ...current, [name]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    if (!signed || submitting) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const response = await contactAPI.submitPartnership({ ...draft, name: agreement.signerName, agreement });
      setDraft(emptyDraft);
      setFeedback({ success: true, message: response.message });
    } catch (error) {
      const failure = error.response?.data;
      if (failure?.code === 'PARTNERSHIP_TERMS_UPDATED') {
        reviewTerms();
        reload();
      }
      setFeedback({ success: false, message: failure?.message || 'Could not send the inquiry. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  }

  const notice = feedback && <p role={feedback.success ? 'status' : 'alert'} className={'flex items-start gap-2 rounded-md px-3 py-2.5 text-sm sm:col-span-2 ' +
    (feedback.success ? 'bg-farm-soft text-farm-forest' : 'bg-red-50 text-red-800')}>
    {feedback.success && <FiCheckCircle className="mt-0.5 shrink-0" aria-hidden="true" />}
    {feedback.message}
  </p>;

  return (
    <section id="partnership-form" ref={sectionRef} aria-labelledby="partnership-form-title"
      className="min-w-0 scroll-mt-24 overflow-hidden rounded-xl border border-farm-line bg-white shadow-sm">
      <header className="border-b border-farm-line bg-farm-surface p-4 sm:px-5">
        <p className="mb-1 text-xs font-semibold text-farm-green">Step {signed ? '2' : '1'} of 2</p>
        <h2 id="partnership-form-title" ref={headingRef} tabIndex={-1} className="text-lg font-bold tracking-tight text-farm-ink">
          {signed ? 'Partnership inquiry' : 'Review the agreement'}
        </h2>
        <p className="mt-2 text-sm leading-6 text-farm-muted">{signed
          ? 'Submit for review and receive your signed copy by email.'
          : 'Read and sign the agreement to continue.'}</p>
        <a className="mt-3 inline-flex items-center gap-2 break-all text-sm font-semibold text-farm-green underline" href={'mailto:' + WORK_EMAIL}>
          <FiMail className="shrink-0" aria-hidden="true" /> {WORK_EMAIL}
        </a>
      </header>

      {!signed && <div className="grid gap-3 p-4 sm:p-5">
        <Feedback loading={loading} error={error} onRetry={reload} />
        {notice}
        {terms && <>
          <TermsDocument terms={terms} />
          <form onSubmit={signTerms} className="grid gap-3">
            <label className="flex items-start gap-2 text-sm leading-6 text-farm-ink">
              <input name="acceptTerms" type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)}
                className="mt-1.5 accent-farm-green" required />
              I accept the agreement and confirm my authority to represent my organization.
            </label>
            <label className={label}>Full name (signature)
              <input name="signature" className={field} autoComplete="name" maxLength={100} value={signature}
                onChange={(event) => setSignature(event.target.value)} required />
            </label>
            <button type="submit" className={submitButton} disabled={!checked || !signature.trim()}>
              Continue to inquiry <FiArrowRight aria-hidden="true" />
            </button>
          </form>
        </>}
      </div>}

      {signed && <form onSubmit={submit} aria-labelledby="partnership-form-title" aria-busy={submitting}>
        <fieldset disabled={submitting} className="grid min-w-0 gap-3 p-4 sm:grid-cols-2 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-farm-soft px-3 py-2 text-sm text-farm-forest sm:col-span-2">
            <span className="inline-flex items-center gap-2"><FiCheckCircle className="shrink-0" aria-hidden="true" /> Signature added</span>
            <button type="button" className="min-h-9 font-semibold underline" onClick={reviewTerms}>Review agreement</button>
          </div>
          <label className={label}>Full name
            <input className={field + ' bg-farm-page'} name="name" autoComplete="name" value={agreement.signerName} readOnly />
          </label>
          <label className={label}>Organization
            <input className={field} name="organization" autoComplete="organization" maxLength={120}
              value={draft.organization} onChange={changeDraft} required />
          </label>
          <label className={label}>Organization website
            <input className={field} name="organizationWebsite" type="url" autoComplete="url" maxLength={2048}
              placeholder="https://example.org" value={draft.organizationWebsite} onChange={changeDraft} required />
          </label>
          <label className={label}>Email for your signed copy
            <input className={field} name="email" type="email" autoComplete="email" maxLength={254}
              value={draft.email} onChange={changeDraft} required />
          </label>
          <label className={label + ' sm:col-span-2'}>Area of interest
            <select className={field} name="partnershipInterest" value={draft.partnershipInterest} onChange={changeDraft} required>
              <option value="">Select an area</option>
              {interests.map((interest) => <option key={interest}>{interest}</option>)}
            </select>
          </label>
          <label className={label + ' sm:col-span-2'}>Proposed collaboration
            <textarea className={field + ' resize-y'} name="message" maxLength={2000} rows={5} value={draft.message} onChange={changeDraft}
              placeholder="Describe your idea, who it would serve, and how we could work together." required />
          </label>
          {notice}
          <button type="submit" className={submitButton + ' sm:col-span-2'} disabled={submitting}>
            <FiSend aria-hidden="true" /> {submitting ? 'Sending inquiry…' : 'Send partnership inquiry'}
          </button>
        </fieldset>
      </form>}
    </section>
  );
}

export default function Partnerships({ workspace = false }) {
  const { data: partners, error, loading, reload } = useWorkspaceData(partnerAPI.list);
  const title = 'Partner with Smart Farm AI';
  const description = 'Help expand access to crop, soil, and weather guidance for refugee and host communities in Turkana.';
  const action = <a href="#partnership-form" className={workspace ? 'workspace-button' : 'farm-cta'}>Start an inquiry <FiArrowDown aria-hidden="true" /></a>;

  return (
    <div className={workspace ? 'workspace-page' : 'mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8'}>
      {workspace ? <PageHeading title={title} description={description} action={action} /> : (
        <PageHero className="rounded-2xl" image="/media/field-team.jpg" title={title} description={description}>{action}</PageHero>
      )}
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-labelledby="current-partners-title" className="min-w-0">
          <h2 id="current-partners-title" className="mb-4 text-xl font-bold tracking-tight text-farm-ink">Our partners</h2>
          <Feedback loading={loading} error={error} onRetry={reload} />
          <div className="grid gap-4 sm:grid-cols-2">
            {partners?.map((partner) => <PartnerCard key={partner.id} partner={partner} />)}
          </div>
        </section>
        <PartnershipForm profile={workspace ? getStoredUser() : null} />
      </div>
    </div>
  );
}
