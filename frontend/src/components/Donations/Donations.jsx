import { createElement, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowDown, FiArrowRight, FiCheckCircle, FiCreditCard, FiHeart, FiLink, FiServer, FiShield, FiSmartphone, FiUsers, FiWifi } from 'react-icons/fi';
import { donationAPI } from '../../services/api';
import { openFlutterwaveCheckout } from '../../services/flutterwave';
import { FARMER_PARTNERSHIPS_PATH, FARMER_SUPPORT_PATH, PARTNERSHIPS_PATH, getStoredUser } from '../../services/session';
import { PageHeading } from '../Dashboard/WorkspaceParts';
import { useWorkspaceData } from '../Dashboard/workspaceData';
import PageHero from '../Layout/PageHero';

const field = 'min-h-11 w-full rounded-md border border-farm-line bg-white px-3 py-2 text-sm font-normal text-farm-ink focus-visible:outline-farm-focus';
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-farm-green px-4 py-2.5 text-sm font-bold text-white hover:bg-farm-green-hover disabled:opacity-55';
const secondary = 'inline-flex min-h-11 items-center justify-center rounded-md border border-farm-line px-4 py-2 text-sm font-semibold hover:bg-farm-soft disabled:opacity-55';
const impact = [
  { title: 'Accessibility', text: 'Keep agricultural tools free for farmers of all income levels.', Icon: FiHeart },
  { title: 'Food security', text: 'Help growers make informed decisions that can reduce crop losses and improve productivity.', Icon: FiShield },
  { title: 'Community empowerment', text: 'Give refugee and host communities equal access to crop, soil, and weather guidance.', Icon: FiUsers },
  { title: 'Digital inclusion', text: 'Make AI-powered farm advice accessible to growers on limited budgets.', Icon: FiWifi },
  { title: 'Partnerships', text: 'Work with NGOs, humanitarian groups, and agricultural institutions to reach more farming communities.', Icon: FiLink },
  { title: 'Sustainability', text: 'Help cover hosting, AI APIs, maintenance, and future development.', Icon: FiServer }
];

const attemptKey = 'smartfarm-donation';
const money = (amount, currency = 'USD') => Number(amount).toLocaleString('en-US', {
  style: 'currency', currency, currencyDisplay: currency === 'USD' ? 'symbol' : 'code',
  minimumFractionDigits: 0, maximumFractionDigits: 2
});

function savedAttempt() {
  try {
    const value = JSON.parse(sessionStorage.getItem(attemptKey));
    return value?.reference && value?.token ? value : null;
  } catch {
    return null;
  }
}

function saveAttempt(attempt) {
  try {
    if (attempt) sessionStorage.setItem(attemptKey, JSON.stringify(attempt));
    else sessionStorage.removeItem(attemptKey);
  } catch {
    // Checkout can continue in the current view when browser storage is unavailable.
  }
}

function DonationCheckout({ user, supportPath }) {
  const { data: options, loading, error: optionsError, reload } = useWorkspaceData(donationAPI.getOptions);
  const [amount, setAmount] = useState('5');
  const [method, setMethod] = useState('card');
  const [exchange, setExchange] = useState({});
  const [attempt, setAttempt] = useState(savedAttempt);
  const [donation, setDonation] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [opening, setOpening] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checkVersion, setCheckVersion] = useState(0);
  const [error, setError] = useState('');
  const [statusError, setStatusError] = useState('');
  const request = useRef(null);
  const paid = donation?.status === 'paid';
  const amountValue = Number(amount);
  const mpesaCharge = method === 'mpesa' && exchange.data && amountValue > 0
    ? Math.round(amountValue * exchange.data.rate) : undefined;
  const mpesaLimitExceeded = mpesaCharge > options?.maximumMpesaCharge;
  const canSubmit = options?.available && !submitting && (method === 'card' || (mpesaCharge > 0 && !mpesaLimitExceeded));

  useEffect(() => {
    if (!attempt || paid) return;
    const controller = new AbortController();
    let timer;
    let remaining = 8;

    async function check() {
      setChecking(true);
      try {
        const response = await donationAPI.getStatus(attempt.reference, attempt.token, controller.signal);
        if (controller.signal.aborted) return;
        setDonation(response.data);
        setStatusError('');
        if (response.data.status === 'pending' && --remaining > 0) timer = setTimeout(check, 12000);
      } catch (requestError) {
        if (!controller.signal.aborted) setStatusError(requestError.response?.data?.message || 'Could not check the donation. Try again.');
      } finally {
        if (!controller.signal.aborted) setChecking(false);
      }
    }

    timer = setTimeout(check, checkVersion ? 0 : 1500);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [attempt, paid, checkVersion]);

  async function openCheckout(payment) {
    setOpening(true);
    setError('');
    try {
      await openFlutterwaveCheckout(payment, { email: payment.email }, () => setCheckVersion((value) => value + 1));
    } catch (requestError) {
      setError(requestError.message || 'Could not open Flutterwave checkout.');
    } finally {
      setOpening(false);
    }
  }

  async function loadExchangeRate() {
    setExchange({ loading: true });
    try {
      const { data } = await donationAPI.getExchangeRate();
      setExchange({ data });
    } catch (requestError) {
      setExchange({ error: requestError.response?.data?.message || 'Could not load the M-Pesa exchange rate.' });
    }
  }

  function chooseMethod(value) {
    setMethod(value);
    setError('');
    if (value === 'mpesa' && !exchange.data && !exchange.loading) void loadExchangeRate();
  }

  async function submit(event) {
    event.preventDefault();
    if (!canSubmit) return;
    const values = new FormData(event.currentTarget);
    const details = { amount: amountValue, currency: options.currency, method, quotedMpesaCharge: mpesaCharge,
      email: String(values.get('email') || '').trim(), phone: values.get('phone')?.trim() };
    const signature = JSON.stringify(details);
    setSubmitting(true);
    setError('');
    try {
      if (request.current?.signature !== signature) request.current = { signature, token: crypto.randomUUID() };
      const { token } = request.current;
      const { data } = await donationAPI.start({ ...details, token });
      const next = { reference: data.reference, token };
      saveAttempt(next);
      setAttempt(next);
      setDonation(data);
      if (data.flutterwaveCheckout) void openCheckout(data);
    } catch (requestError) {
      const failure = requestError.response?.data;
      if (failure?.code === 'MPESA_RATE_CHANGED') setExchange({ data: failure.data });
      setError(failure?.message || 'Could not start checkout. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    request.current = null;
    saveAttempt(null);
    setAttempt(null);
    setDonation(null);
    setError('');
    setStatusError('');
    setChecking(false);
  }

  const statusSupport = supportPath + '?topic=payment' + (attempt ? '&payment=' + encodeURIComponent(attempt.reference) : '') + '#contact-form';
  return (
    <section id="donation-checkout" aria-labelledby="donate-title" className="scroll-mt-24 rounded-xl border border-farm-line bg-white p-5 shadow-sm sm:p-7 lg:col-start-2 lg:row-start-1">
      <h2 id="donate-title" className="text-xl font-bold text-farm-ink">{attempt ? paid ? 'Thank you for your support' : 'Donation status' : 'Make a donation'}</h2>
      {attempt ? (
        <div className="mt-4 space-y-3 text-sm text-farm-muted">
          <p role="status">{paid ? 'Flutterwave confirmed your ' + (donation.sandbox ? 'test donation' : 'donation') + '.'
            : donation ? 'Your payment is awaiting confirmation.' : 'Looking up your donation…'}</p>
          {donation && <p className="flex items-center gap-2 font-semibold text-farm-ink">{paid && <FiCheckCircle aria-hidden="true" />}{money(donation.amount, donation.currency)} · {donation.method === 'mpesa' ? 'M-Pesa' : 'Card'}</p>}
          {donation?.charge && donation.charge.currency !== donation.currency && <p>M-Pesa charge {money(donation.charge.amount, donation.charge.currency)}</p>}
          <p className="break-all">Reference {attempt.reference}</p>
          {donation?.receipt && <p className="break-all">Flutterwave transaction {donation.receipt}</p>}
          {statusError && <p role="alert" className="text-red-800">{statusError}</p>}
          {error && <p role="alert" className="text-red-800">{error}</p>}
          <div className="flex flex-wrap gap-2">
            {donation?.flutterwaveCheckout && <button type="button" className={primary} disabled={opening} onClick={() => openCheckout(donation)}>{opening ? 'Opening checkout…' : 'Open Flutterwave checkout'}</button>}
            {!paid && <button type="button" className={secondary} disabled={checking} onClick={() => setCheckVersion((value) => value + 1)}>{checking ? 'Checking…' : 'Check status'}</button>}
            <button type="button" className={secondary} disabled={opening} onClick={reset}>{paid ? 'Make another donation' : 'Back to donation form'}</button>
          </div>
          <Link className="font-semibold text-farm-green underline" to={statusSupport}>Get payment help</Link>
        </div>
      ) : (
        <>
          <p className="mt-2 text-sm leading-6 text-farm-muted">Choose a one-time amount in US dollars.</p>
          {loading && <p className="mt-4 text-sm" role="status">Checking payment availability…</p>}
          {(!loading && !options?.available) && <div className="mt-4 space-y-3 text-sm" role="status">
            <p>{optionsError || (options?.paused ? 'Donation checkout is paused for maintenance.' : 'Donation checkout is temporarily unavailable.')}</p>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className={secondary} onClick={reload}>Check availability</button>
              <Link className="font-semibold text-farm-green underline" to={statusSupport}>Contact support</Link>
            </div>
          </div>}
          {options?.available && <form className="mt-5 grid gap-4" onSubmit={submit} aria-busy={submitting}>
            <fieldset disabled={submitting}>
              <legend className="mb-2 text-sm font-semibold">Suggested amounts</legend>
              <div className="grid grid-cols-3 gap-2">
                {options.presets.map((value) => <button key={value} type="button" aria-pressed={amountValue === value}
                  className={secondary + (amountValue === value ? ' border-farm-green bg-farm-soft text-farm-forest' : '')}
                  onClick={() => setAmount(String(value))}>{money(value)}</button>)}
              </div>
            </fieldset>
            <label className="grid gap-1.5 text-sm font-semibold">Donation amount (USD)
              <input type="number" name="amount" className={field} min="0.01" max={options.maximumAmount} step="0.01" inputMode="decimal" value={amount}
                onChange={(event) => setAmount(event.target.value)} required disabled={submitting} />
            </label>
            <fieldset disabled={submitting}>
              <legend className="mb-2 text-sm font-semibold">Payment method</legend>
              <div className="grid grid-cols-2 gap-2">
                {[['mpesa', 'M-Pesa', FiSmartphone], ['card', 'Card', FiCreditCard]].map(([value, label, Icon]) => (
                  <label key={value} className={'flex min-h-11 items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold ' + (method === value ? 'border-farm-green bg-farm-soft' : 'border-farm-line')}>
                    <input name="method" type="radio" value={value} checked={method === value} onChange={() => chooseMethod(value)} className="accent-farm-green" />
                    {createElement(Icon, { 'aria-hidden': true })} {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="grid gap-1.5 text-sm font-semibold">Email for your receipt
              <input name="email" type="email" autoComplete="email" className={field} defaultValue={user?.email || ''} maxLength={254} disabled={submitting} required />
            </label>
            {method === 'mpesa' && <>
              <label className="grid gap-1.5 text-sm font-semibold">M-Pesa phone number
                <input name="phone" type="tel" autoComplete="tel" className={field} defaultValue={user?.phone || ''} placeholder="07XX XXX XXX" maxLength={30} disabled={submitting} required />
              </label>
              <div className="rounded-md bg-farm-surface px-3 py-2 text-sm" aria-live="polite">
                {exchange.loading && <p>Getting the M-Pesa exchange rate…</p>}
                {exchange.error && <><p>{exchange.error}</p><button type="button" className={secondary + ' mt-2'} onClick={loadExchangeRate}>Retry rate lookup</button></>}
                {mpesaCharge > 0 && <p>M-Pesa charge <strong>{money(mpesaCharge, 'KES')}</strong> · Rate dated {exchange.data.date}</p>}
                {mpesaLimitExceeded && <p role="alert" className="mt-1 text-red-800">The M-Pesa limit is {money(options.maximumMpesaCharge, 'KES')}.</p>}
              </div>
            </>}
            {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
            <button type="submit" className={primary} disabled={!canSubmit}><FiHeart aria-hidden="true" />
              {submitting ? 'Preparing checkout…' : 'Donate'}
              {!submitting && amountValue > 0 ? ' ' + money(amountValue) : ''}
            </button>
          </form>}
        </>
      )}
    </section>
  );
}

export default function Donations({ workspace = false }) {
  const supportPath = workspace ? FARMER_SUPPORT_PATH : '/contact';
  const partnershipsPath = workspace ? FARMER_PARTNERSHIPS_PATH : PARTNERSHIPS_PATH;
  const description = 'Help keep crop checks, soil advice, and local weather guidance free for farmers in Turkana.';
  return (
    <div className={workspace ? 'workspace-page' : 'mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8'}>
      {workspace ? <PageHeading title="Support Smart Farm AI" description={description} /> : (
        <PageHero image="/media/farmers-market.jpg" className="rounded-2xl" title="Support Smart Farm AI" description={description}>
          <a className="farm-cta" href="#donation-checkout">Donate <FiArrowDown aria-hidden="true" /></a>
        </PageHero>
      )}
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <DonationCheckout user={workspace ? getStoredUser() : null} supportPath={supportPath} />
        <section className="rounded-xl border border-farm-line bg-farm-surface p-5 sm:p-7 lg:col-start-1 lg:row-start-1" aria-labelledby="impact-title">
          <h2 id="impact-title" className="text-xl font-bold text-farm-ink">What your donation supports</h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {impact.map(({ title, text, Icon }) => <li key={title} className="rounded-lg border border-farm-line bg-white p-4">
              {createElement(Icon, { size: 19, className: 'mb-2 text-farm-green', 'aria-hidden': true })}
              <h3 className="text-sm font-bold text-farm-ink">{title}</h3>
              <p className="mt-1 text-sm leading-6 text-farm-muted">{text}</p>
            </li>)}
          </ul>
          <Link to={partnershipsPath + '#partnership-form'} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-farm-green underline">
            Discuss a partnership <FiArrowRight aria-hidden="true" />
          </Link>
        </section>
      </div>
    </div>
  );
}
