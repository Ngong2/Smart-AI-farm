const { createHash, randomBytes } = require('node:crypto');
const { body: validateBody } = require('express-validator');
const Donation = require('../models/Donation');
const { getPaymentSettings } = require('../config/payments');
const { normalizePhone } = require('../utils/mpesa');
const { getUsdToKesRate } = require('../utils/exchangeRates');
const flutterwave = require('../utils/flutterwave');

const presets = [2, 5, 10];
const maximumAmount = 5_000;
const maximumMpesaCharge = 640_000;
const donationReference = /^SD[A-F\d]{24}$/;
const requestToken = /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;
const hashToken = (token) => createHash('sha256').update(token).digest('hex');

function donationCharge(donation) {
  return { amount: donation.chargeAmount ?? donation.amount, currency: donation.chargeCurrency || donation.currency || 'KES' };
}

function donationData(donation, config) {
  return {
    reference: donation.reference,
    amount: donation.amount,
    currency: donation.currency || 'KES',
    charge: donationCharge(donation),
    method: donation.method,
    status: donation.status,
    sandbox: !donation.production,
    receipt: donation.receipt || null,
    ...(donation.status === 'pending' && config && config.production === donation.production ? {
      email: donation.email,
      flutterwaveCheckout: { publicKey: config.publicKey, phone: donation.phone }
    } : {})
  };
}

function getDonationOptions(req, res) {
  const { checkout } = getPaymentSettings();
  return res.set('Cache-Control', 'no-store').json({ success: true, data: {
    ...checkout, presets, currency: 'USD', maximumAmount, maximumMpesaCharge
  } });
}

async function getDonationExchangeRate(req, res) {
  res.set('Cache-Control', 'no-store');
  const data = await getUsdToKesRate().catch(() => null);
  if (!data) return res.status(503).json({ success: false, message: 'The M-Pesa exchange rate is unavailable. Try again in a moment.' });
  return res.json({ success: true, data });
}

function getPaymentReadiness(req, res) {
  return res.set('Cache-Control', 'no-store').json({ success: true, data: getPaymentSettings().readiness });
}

async function startDonation(req, res) {
  const { amount, currency, method, quotedMpesaCharge, email: emailInput, phone: phoneInput, token } = req.body || {};
  const email = typeof emailInput === 'string' ? emailInput.trim().toLowerCase() : '';
  const phone = method === 'mpesa' ? normalizePhone(phoneInput) : undefined;
  res.set('Cache-Control', 'no-store');

  if (currency !== 'USD') {
    return res.status(400).json({ success: false, message: 'Refresh the donation page to enter an amount in US dollars.' });
  }
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0.01 || amount > maximumAmount || amount !== Number(amount.toFixed(2))) {
    return res.status(400).json({ success: false, message: 'Enter an amount from $0.01 to $5,000 with up to two decimal places.' });
  }
  if (!['mpesa', 'card'].includes(method) || (method === 'mpesa' && !phone)) {
    return res.status(400).json({ success: false, message: 'Choose a payment method and enter a valid Kenyan number for M-Pesa.' });
  }
  const emailValidation = await validateBody('email').isEmail().run({ body: { email } });
  if (email.length > 254 || !emailValidation.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Enter a valid email address for your receipt.' });
  }
  if (typeof token !== 'string' || !requestToken.test(token)) {
    return res.status(400).json({ success: false, message: 'Reload the page before starting your donation.' });
  }

  const requestHash = hashToken(token);
  const { checkoutConfig } = getPaymentSettings();
  const matchesRequest = (donation) => donation?.currency === currency && donation.amount === amount && donation.method === method &&
    donation.email === email && donation.phone === phone && (method !== 'mpesa' || donation.chargeAmount === quotedMpesaCharge);
  const existing = await Donation.findOne({ requestHash });
  if (existing) {
    if (!matchesRequest(existing)) {
      return res.status(409).json({ success: false, message: 'A different donation was already started. Start a new donation to change the details.' });
    }
    return res.json({ success: true, data: donationData(existing, checkoutConfig) });
  }
  if (!checkoutConfig) return res.status(503).json({ success: false, message: 'Donation checkout is currently unavailable.' });

  let charge;
  if (method === 'mpesa') {
    const exchangeRate = await getUsdToKesRate().catch(() => null);
    if (!exchangeRate) return res.status(503).json({ success: false, message: 'The M-Pesa exchange rate is unavailable. Try again in a moment.' });
    const chargeAmount = Math.round(amount * exchangeRate.rate);
    if (chargeAmount !== quotedMpesaCharge) {
      return res.status(409).json({ success: false, code: 'MPESA_RATE_CHANGED', data: exchangeRate,
        message: 'The M-Pesa amount has changed. Review the new amount before continuing.' });
    }
    if (chargeAmount < 1 || chargeAmount > maximumMpesaCharge) {
      return res.status(400).json({ success: false, message: 'Choose an amount within the M-Pesa limit of KES 1 to KES 640,000.' });
    }
    charge = { chargeAmount, chargeCurrency: 'KES' };
  }

  await Donation.init();
  let donation;
  try {
    donation = await Donation.create({
      reference: 'SD' + randomBytes(12).toString('hex').toUpperCase(),
      requestHash, amount, currency, method, email, phone, ...charge, production: checkoutConfig.production
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
    donation = await Donation.findOne({ requestHash });
    if (!matchesRequest(donation)) {
      return res.status(409).json({ success: false, message: 'A different donation was already started. Start a new donation to change the details.' });
    }
  }
  return res.status(201).json({ success: true, data: donationData(donation, checkoutConfig) });
}

async function verifyDonation(config, donation, transactionId) {
  const { reference, method } = donation;
  const result = await flutterwave.verifyPayment(config, { reference, method, ...donationCharge(donation) }, transactionId);
  if (result?.status !== 'confirmed') return null;
  const confirmedAt = new Date();
  return await Donation.findOneAndUpdate({ _id: donation._id, status: 'pending' }, {
    $set: {
      status: 'paid', receipt: result.receipt, paidAt: confirmedAt,
      ...(config.production ? { receiptEmailDueAt: confirmedAt } : {})
    }
  }, { returnDocument: 'after' }) || await Donation.findById(donation._id);
}

async function getDonation(req, res) {
  const { reference } = req.params;
  const token = req.get('x-donation-token');
  res.set('Cache-Control', 'no-store');
  const notFound = () => res.status(404).json({ success: false, message: 'Donation not found.' });
  if (!donationReference.test(reference) || typeof token !== 'string' || !requestToken.test(token)) return notFound();

  const donation = await Donation.findOne({ reference, requestHash: hashToken(token) });
  if (!donation) return notFound();

  const { config, checkoutConfig } = getPaymentSettings();
  let current = donation;
  if (config && config.production === donation.production && donation.status === 'pending') {
    const now = new Date();
    const claimed = await Donation.findOneAndUpdate({
      _id: donation._id, status: 'pending',
      $or: [{ lastCheckedAt: { $exists: false } }, { lastCheckedAt: { $lte: new Date(+now - 10_000) } }]
    }, { $set: { lastCheckedAt: now } }, { returnDocument: 'after' });
    if (claimed) current = await verifyDonation(config, claimed).catch(() => null) || donation;
  }
  return res.json({ success: true, data: donationData(current, checkoutConfig) });
}

async function flutterwaveWebhook(req, res) {
  const config = flutterwave.getFlutterwaveConfig();
  if (!config?.webhookSecret) return res.sendStatus(503);
  if (!flutterwave.validWebhookSignature(config, req.get('verif-hash'))) return res.sendStatus(401);

  const { event, data } = req.body || {};
  if (event !== 'charge.completed' || data?.status !== 'successful' || typeof data.tx_ref !== 'string' ||
      !donationReference.test(data.tx_ref) || !/^\d{1,24}$/.test(String(data.id))) {
    return res.sendStatus(200);
  }
  const donation = await Donation.findOne({ reference: data.tx_ref, production: config.production, status: 'pending' });
  if (!donation) return res.sendStatus(200);
  const confirmed = await verifyDonation(config, donation, data.id).catch(() => null);
  return res.sendStatus(confirmed ? 200 : 503);
}

module.exports = { getDonationOptions, getDonationExchangeRate, getPaymentReadiness, startDonation, getDonation, flutterwaveWebhook };
