const nodemailer = require('nodemailer');

const composer = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'windows' });
const sendScopes = new Set([
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://mail.google.com/'
]);
let accessToken;
let expiresAt = 0;

function gmailError(code, reason) {
  const error = new Error('Gmail delivery failed.');
  error.code = typeof reason === 'string' && /^[a-z][a-z_]{1,63}$/i.test(reason) ? `${code} (${reason})` : code;
  return error;
}

async function gmailRequest(url, options, operation) {
  try {
    return await fetch(url, { ...options, signal: AbortSignal.timeout(10000) });
  } catch (error) {
    throw gmailError(`GMAIL_${operation}_${error.name === 'TimeoutError' ? 'TIMEOUT' : 'CONNECTION_FAILED'}`);
  }
}

async function getAccessToken({ clientId, clientSecret, refreshToken }) {
  if (Date.now() < expiresAt) return accessToken;

  const response = await gmailRequest('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token'
    })
  }, 'OAUTH');
  const token = await response.json().catch(() => ({}));
  if (!response.ok) throw gmailError(`GMAIL_OAUTH_${response.status}`, token.error);
  if (!token.access_token) throw gmailError('GMAIL_OAUTH_NO_TOKEN');
  if (typeof token.scope === 'string' && !token.scope.split(/\s+/).some((scope) => sendScopes.has(scope))) {
    throw gmailError('GMAIL_SCOPE_MISSING');
  }

  accessToken = token.access_token;
  expiresAt = Date.now() + (Number(token.expires_in) - 60) * 1000;
  return accessToken;
}

function sendGmailMessage(raw, token) {
  return gmailRequest('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw })
  }, 'SEND');
}

function getGmailSettings() {
  const env = process.env;
  const address = env.GMAIL_USER?.trim() || env.MAIL_USER?.trim() || env.SMTP_USER?.trim() || env.MAIL_FROM_EMAIL?.trim();
  const clientId = env.GMAIL_CLIENT_ID?.trim();
  const clientSecret = env.GMAIL_CLIENT_SECRET?.trim();
  const refreshToken = env.GMAIL_REFRESH_TOKEN?.trim();
  if (!address || !clientId || !clientSecret || !refreshToken) throw gmailError('GMAIL_CONFIG_MISSING');
  return { address, credentials: { clientId, clientSecret, refreshToken } };
}

async function verifyGmailAuthorization() {
  await getAccessToken(getGmailSettings().credentials);
}

async function sendViaGmail(email, message) {
  const { address, credentials } = getGmailSettings();
  let token = await getAccessToken(credentials);
  const { message: mime } = await composer.sendMail({
    from: { name: process.env.MAIL_FROM_NAME || 'Smart Farm AI', address },
    to: email,
    ...message
  });
  const raw = mime.toString('base64url');
  let response = await sendGmailMessage(raw, token);
  if (response.status === 401) {
    await response.body?.cancel().catch(() => {});
    if (token === accessToken) expiresAt = 0;
    token = await getAccessToken(credentials);
    response = await sendGmailMessage(raw, token);
  }
  if (!response.ok) {
    if (response.status === 401 && token === accessToken) expiresAt = 0;
    const { error } = await response.json().catch(() => ({}));
    const detail = Array.isArray(error?.details) && error.details.find((item) => item?.reason);
    const reason = detail?.reason || error?.errors?.[0]?.reason || error?.status;
    throw gmailError(`GMAIL_SEND_${response.status}`, reason);
  }
  await response.body?.cancel().catch(() => {});
}

module.exports = { sendViaGmail, verifyGmailAuthorization };
