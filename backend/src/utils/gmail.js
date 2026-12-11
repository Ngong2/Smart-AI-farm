const nodemailer = require('nodemailer');

const composer = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'windows' });
let accessToken;
let expiresAt = 0;

function gmailError(code) {
  const error = new Error('Gmail delivery failed.');
  error.code = code;
  return error;
}

async function getAccessToken({ clientId, clientSecret, refreshToken }) {
  if (Date.now() < expiresAt) return accessToken;

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token'
    }),
    signal: AbortSignal.timeout(10000)
  });
  const token = await response.json().catch(() => ({}));
  if (!response.ok) throw gmailError(`GMAIL_OAUTH_${response.status}`);
  if (!token.access_token) throw gmailError('GMAIL_OAUTH_NO_TOKEN');

  accessToken = token.access_token;
  expiresAt = Date.now() + (Number(token.expires_in) - 60) * 1000;
  return accessToken;
}

async function sendViaGmail(email, message) {
  const env = process.env;
  const address = env.GMAIL_USER?.trim() || env.MAIL_USER?.trim() || env.SMTP_USER?.trim();
  const clientId = env.GMAIL_CLIENT_ID?.trim();
  const clientSecret = env.GMAIL_CLIENT_SECRET?.trim();
  const refreshToken = env.GMAIL_REFRESH_TOKEN?.trim();
  if (!address || !clientId || !clientSecret || !refreshToken) throw gmailError('GMAIL_CONFIG_MISSING');

  const token = await getAccessToken({ clientId, clientSecret, refreshToken });
  const { message: raw } = await composer.sendMail({
    from: { name: env.MAIL_FROM_NAME || 'Smart Farm AI', address },
    to: email,
    ...message
  });
  const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw: raw.toString('base64url') }),
    signal: AbortSignal.timeout(10000)
  });
  await response.body?.cancel();
  if (!response.ok) {
    if (response.status === 401 && token === accessToken) expiresAt = 0;
    throw gmailError(`GMAIL_SEND_${response.status}`);
  }
}

module.exports = { sendViaGmail };
