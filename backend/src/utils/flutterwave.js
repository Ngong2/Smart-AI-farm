const axios = require('axios');
const { timingSafeEqual } = require('node:crypto');

const webhookPath = '/api/payments/flutterwave/webhook';
const api = axios.create({ baseURL: 'https://api.flutterwave.com/v3', timeout: 12_000, maxRedirects: 0 });

function getFlutterwaveConfig(env = process.env) {
  const publicKey = env.FLUTTERWAVE_PUBLIC_KEY?.trim();
  const secretKey = env.FLUTTERWAVE_SECRET_KEY?.trim();
  const publicMode = /^FLWPUBK(_TEST)?-[\w-]+$/.exec(publicKey || '');
  const secretMode = /^FLWSECK(_TEST)?-[\w-]+$/.exec(secretKey || '');
  if (!publicMode || !secretMode || publicMode[1] !== secretMode[1]) return null;
  return { publicKey, secretKey, production: !secretMode[1], webhookSecret: env.FLUTTERWAVE_WEBHOOK_SECRET?.trim() };
}

const headers = ({ secretKey }) => ({ Authorization: `Bearer ${secretKey}` });
const validId = (value) => /^\d{1,24}$/.test(String(value));

async function verifyPayment(config, payment, transactionId) {
  if (transactionId != null && !validId(transactionId)) return null;
  const options = { headers: headers(config) };
  if (transactionId == null) options.params = { tx_ref: payment.reference };
  const path = transactionId == null ? '/transactions/verify_by_reference' : `/transactions/${transactionId}/verify`;
  const { data } = await api.get(path, options);
  const transaction = data?.data;
  if (data?.status !== 'success' || transaction?.tx_ref !== payment.reference || transaction.currency !== payment.currency ||
      transaction.payment_type !== payment.method || Number(transaction.amount) !== payment.amount || !validId(transaction.id) ||
      (transactionId != null && String(transaction.id) !== String(transactionId))) return null;

  if (transaction.status === 'successful') return { status: 'confirmed', receipt: String(transaction.id) };
  return null;
}

function validWebhookSignature(config, signature) {
  if (!config.webhookSecret || typeof signature !== 'string') return false;
  const expected = Buffer.from(config.webhookSecret);
  const received = Buffer.from(signature);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

module.exports = { webhookPath, getFlutterwaveConfig, verifyPayment, validWebhookSignature };
