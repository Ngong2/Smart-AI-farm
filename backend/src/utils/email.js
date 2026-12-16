const nodemailer = require('nodemailer');
const { join } = require('node:path');
const { getPasswordResetUrl } = require('../config/frontend');
const { sendViaGmail, verifyGmailAuthorization } = require('./gmail');

const emailLogo = {
  filename: 'smart-farm-ai.png',
  path: join(__dirname, '..', 'assets', 'smart-farm-ai-email.png'),
  cid: 'smart-farm-ai-logo@smart-ai-farm-opal.vercel.app'
};
const contactAddress = () => process.env.CONTACT_EMAIL?.trim() || 'smartfarmai02@gmail.com';
const escapeHtml = (value = '') => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const nairobiDateTime = new Intl.DateTimeFormat('en-KE', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Africa/Nairobi' });
const formatMoney = (amount, currency) => new Intl.NumberFormat('en-KE', { style: 'currency', currency, currencyDisplay: 'code' }).format(amount);
let emailDeliveryCheck;

function brandedMessage({ subject, preview, text, content, footer }) {
  return {
    subject,
    text,
    attachments: [emailLogo],
    html: `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${subject}</title>
</head>
<body style="margin:0;padding:0;background-color:#edf5ed;color:#142f23;font-family:Arial,sans-serif">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${preview}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#edf5ed">
    <tr>
      <td align="center" style="padding:24px 12px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="width:100%;max-width:560px;border:1px solid #cbded0;border-radius:12px">
          <tr>
            <td align="center" bgcolor="#ffffff" style="padding:18px 24px;border-top:5px solid #133f2c;border-bottom:1px solid #cbded0;border-radius:11px 11px 0 0">
              <img src="cid:${emailLogo.cid}" width="212" height="106" alt="Smart Farm AI" style="display:block;width:212px;max-width:100%;height:auto;border:0;color:#133f2c;font:700 22px Arial,sans-serif">
            </td>
          </tr>
          <tr>
            <td style="padding:28px 24px 24px">${content}</td>
          </tr>
          <tr>
            <td bgcolor="#f4faf5" style="padding:18px 24px;border-top:1px solid #cbded0;border-radius:0 0 11px 11px">${footer}</td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
  };
}

function accountMessage({ url, code, subject, title, preview, description, action, expiry, ignore }) {
  const link = escapeHtml(url);
  const content = `
    <h1 style="margin:0 0 12px;color:#142f23;font-size:28px;line-height:1.2">${title}</h1>
    <p style="margin:0 0 22px;color:#435d4f;font-size:16px;line-height:1.6">${description}</p>
    ${code ? `<p style="margin:0;padding:16px 22px;background:#edf5ed;color:#133f2c;border-radius:7px;font:bold 30px monospace;letter-spacing:7px">${code}</p>` : `<table role="presentation" cellpadding="0" cellspacing="0">
      <tr><td bgcolor="#206344" style="border-radius:7px">
        <a href="${link}" style="display:inline-block;padding:14px 22px;color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none">${action}</a>
      </td></tr>
    </table>`}
    <p style="margin:16px 0 0;color:#174e35;font-size:14px;line-height:1.55"><strong>${expiry}</strong></p>`;
  const footer = `
    ${link ? `<p style="margin:0 0 6px;color:#435d4f;font-size:13px;line-height:1.55">If the button doesn’t open, copy and paste this link into your browser.</p>
    <p style="margin:0 0 14px;color:#206344;font-size:13px;line-height:1.55;word-break:break-all"><a href="${link}" style="color:#206344;text-decoration:underline">${link}</a></p>` : ''}
    <p style="margin:0;color:#435d4f;font-size:13px;line-height:1.55">${ignore}</p>`;
  return brandedMessage({ subject, preview, text: ['Smart Farm AI', description, code || url, expiry + ' ' + ignore].join('\n\n'), content, footer });
}

const passwordResetMessage = (url) => accountMessage({
  url,
  subject: 'Reset your Smart Farm AI password',
  title: 'Reset your password',
  preview: 'Choose a new password for your Smart Farm AI account within one hour.',
  description: 'Use the secure link below to choose a new password for your Smart Farm AI account.',
  action: 'Reset password',
  expiry: 'This link expires in one hour.',
  ignore: 'If you did not request a password reset, you can ignore this email.'
});

const emailVerificationMessage = (code) => accountMessage({
  code,
  subject: 'Your Smart Farm AI verification code',
  title: 'Your verification code',
  preview: 'Your one-time code expires in 10 minutes.',
  description: 'Enter this 6-digit code on the Smart Farm AI verification page you opened.',
  expiry: 'This code expires in 10 minutes.',
  ignore: 'Keep this code private. You can ignore this email if it arrived unexpectedly.'
});

function getMailTransport() {
  const env = process.env;
  const transport = env.MAIL_TRANSPORT?.trim().toLowerCase();
  const gmailConfigured = [env.GMAIL_CLIENT_ID, env.GMAIL_CLIENT_SECRET, env.GMAIL_REFRESH_TOKEN].some((value) => value?.trim());
  if (transport && transport !== 'smtp' && transport !== 'gmail-api') {
    throw Object.assign(new Error('Choose gmail-api or smtp for MAIL_TRANSPORT.'), { code: 'MAIL_TRANSPORT_INVALID' });
  }
  return transport || (gmailConfigured ? 'gmail-api' : 'smtp');
}

function getSmtpTransport() {
  const env = process.env;
  const prefix = env.SMTP_HOST ? 'SMTP' : 'MAIL';
  const host = env[`${prefix}_HOST`];
  const port = Number(env[`${prefix}_PORT`]);
  const user = env[`${prefix}_USER`];
  const pass = env[`${prefix}_PASSWORD`];
  const secureSetting = env[`${prefix}_SECURE`];
  const secure = secureSetting ? secureSetting.toLowerCase() === 'true' : port === 465;
  const from = prefix === 'SMTP'
    ? env.SMTP_FROM || { name: 'Smart Farm AI', address: user }
    : { name: env.MAIL_FROM_NAME || 'Smart Farm AI', address: env.MAIL_FROM_EMAIL || user };

  if (!host || !Number.isInteger(port) || port < 1 || port > 65535 || !user || !pass) {
    throw Object.assign(new Error('Configure the mail host, port, username, and app password before sending emails.'), {
      code: 'SMTP_CONFIG_MISSING'
    });
  }

  const onRenderFree = env.RENDER === 'true' && env.RENDER_CPU_COUNT === '0.1';
  if (onRenderFree && [25, 465, 587].includes(port)) {
    throw Object.assign(new Error('Render Free blocks the configured SMTP port.'), {
      code: 'RENDER_FREE_SMTP_BLOCKED'
    });
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    requireTLS: !secure && host.toLowerCase() === 'smtp.gmail.com',
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 30000,
    auth: { user, pass }
  });

  return { transporter, from };
}

async function verifyEmailTransport(transport) {
  if (transport === 'gmail-api') return verifyGmailAuthorization();
  const { transporter } = getSmtpTransport();
  await transporter.verify();
}

async function checkEmailDelivery() {
  let transport;
  try {
    transport = getMailTransport();
    await verifyEmailTransport(transport);
    return { available: true, transport };
  } catch (error) {
    const code = error.code || error.name;
    const errorCode = typeof code === 'string' && /^[A-Z][A-Z_0-9]*(?: \([a-z_]+\))?$/i.test(code)
      ? code : 'MAIL_CONNECTION_FAILED';
    const renderCpuCount = process.env.RENDER === 'true' ? Number(process.env.RENDER_CPU_COUNT) : undefined;
    console.error('[emailDelivery] Mail connection check failed', JSON.stringify({
      transport,
      errorCode,
      ...(renderCpuCount > 0 && { renderCpuCount })
    }));
    return { available: false, transport, errorCode };
  }
}

function getEmailDeliveryState() {
  const now = Date.now();
  if (!emailDeliveryCheck || emailDeliveryCheck.expires <= now) {
    emailDeliveryCheck = { expires: now + 60 * 1000, result: checkEmailDelivery() };
  }
  return emailDeliveryCheck.result;
}

const sendEmail = async (email, message) => {
  if (getMailTransport() === 'gmail-api') return sendViaGmail(email, message);
  const { transporter, from } = getSmtpTransport();
  await transporter.sendMail({ from, to: email, ...message });
};

const sendPasswordResetEmail = (email, token, origin) => sendEmail(email, passwordResetMessage(getPasswordResetUrl(token, origin)));
const sendEmailVerification = (email, code) => sendEmail(email, emailVerificationMessage(code));

function sendInquiryNotification(request) {
  const subject = request.topic === 'Partnership' ? 'New Smart Farm AI partnership inquiry' : 'New Smart Farm AI contact request';
  const details = [
    `Topic ${request.topic}`,
    `Contact ${request.name} <${request.email}>`,
    request.organization && `Organization ${request.organization}`,
    request.organizationWebsite && `Website ${request.organizationWebsite}`,
    request.partnershipInterest && `Area of interest ${request.partnershipInterest}`,
    request.partnershipAgreement && `Partnership document acknowledged by ${request.partnershipAgreement.signerName} (version ${request.partnershipAgreement.version})`,
    request.phone && `Phone ${request.phone}`,
    request.gpsLocation && `Location ${request.gpsLocation}`
  ];
  return sendEmail(contactAddress(), {
    subject,
    replyTo: { address: request.email, name: request.name },
    text: `${details.filter(Boolean).join('\n')}\n\n${request.message}`
  });
}

async function sendPartnershipReceipt(request, terms) {
  const { signerName, acceptedAt } = request.partnershipAgreement;
  const contact = contactAddress();
  const signedOn = `${nairobiDateTime.format(acceptedAt)} EAT`;
  const subject = 'Thank you for signing with Smart Farm AI';
  const preview = 'Your partnership inquiry has been received. We’ll review your proposal and follow up by email.';
  const introduction = 'Thank you for signing the agreement and sharing your proposal with Smart Farm AI.';
  const nextStep = 'Our team will review your inquiry and follow up by email.';
  const signature = [
    `Organization ${request.organization}`,
    `Signed by ${signerName}`,
    `Acknowledged ${signedOn}`
  ];
  const text = [
    `Hello ${signerName},`,
    introduction,
    nextStep,
    `${terms.title}\n${signature.join('\n')}`,
    ...terms.sections.map(({ title, text }, index) => `${index + 1}. ${title}\n${text}`),
    `For questions about your inquiry, email ${contact}.`
  ].join('\n\n');
  const content = `
    <h1 style="margin:0 0 12px;color:#142f23;font-size:28px;line-height:1.2">Thank you for signing</h1>
    <p style="margin:0 0 12px;color:#435d4f;font-size:16px;line-height:1.6">Hello ${escapeHtml(signerName)},</p>
    <p style="margin:0 0 16px;color:#435d4f;font-size:16px;line-height:1.6">${introduction}</p>
    <p style="margin:0 0 20px;color:#435d4f;font-size:14px;line-height:1.6"><strong style="color:#174e35">What happens next</strong><br>${nextStep}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f4faf5" style="border:1px solid #cbded0;border-radius:8px">
      <tr><td style="padding:16px">
        <h2 style="margin:0 0 8px;color:#133f2c;font-size:19px">${escapeHtml(terms.title)}</h2>
        <p style="margin:0;color:#435d4f;font-size:14px;line-height:1.6">${signature.map(escapeHtml).join('<br>')}</p>
      </td></tr>
    </table>
    <ol style="margin:18px 0 0;padding-left:24px;color:#435d4f;font-size:14px;line-height:1.6">
      ${terms.sections.map(({ title, text }) => `<li style="margin-bottom:10px"><strong style="color:#142f23">${escapeHtml(title)}</strong><br>${escapeHtml(text)}</li>`).join('')}
    </ol>`;
  const footer = `<p style="margin:0;color:#435d4f;font-size:13px;line-height:1.55">Questions about your inquiry? <a href="mailto:${escapeHtml(contact)}" style="color:#206344">${escapeHtml(contact)}</a></p>`;
  return sendEmail(request.email, { ...brandedMessage({ subject, preview, text, content, footer }), replyTo: contact });
}

function sendDonationReceipt(donation) {
  const contact = contactAddress();
  const subject = 'Thank you for supporting Smart Farm AI';
  const title = 'Thank you for your donation';
  const preview = 'Your donation is confirmed. Here are the details for your records.';
  const message = 'We received your donation. Your support helps keep crop health, weather and soil guidance free for refugee and host community farmers in Kakuma, Kenya.';
  const currency = donation.currency || 'KES';
  const details = [['Donation amount', formatMoney(donation.amount, currency)]];
  if (donation.chargeCurrency && donation.chargeAmount != null && donation.chargeCurrency !== currency) {
    details.push(['Amount charged', formatMoney(donation.chargeAmount, donation.chargeCurrency)]);
  }
  details.push(
    ['Payment method', donation.method === 'mpesa' ? 'M-Pesa' : 'Card'],
    ['Confirmed on', `${nairobiDateTime.format(donation.paidAt)} EAT`],
    ['Donation reference', donation.reference],
    ['Flutterwave transaction', donation.receipt]
  );
  const text = [
    title,
    message,
    details.map(([label, value]) => `${label} ${value}`).join('\n'),
    'The Smart Farm AI team',
    `Questions about your donation? Reply to this email or contact ${contact}.`
  ].join('\n\n');
  const content = `
    <h1 style="margin:0 0 12px;color:#142f23;font-size:28px;line-height:1.2">${title}</h1>
    <p style="margin:0 0 20px;color:#435d4f;font-size:16px;line-height:1.6">${message}</p>
    <table width="100%" cellpadding="0" cellspacing="0" bgcolor="#f4faf5" style="border:1px solid #cbded0;border-radius:8px;font-size:14px;line-height:1.5">
      ${details.map(([label, value]) => `<tr>
        <th scope="row" align="left" style="padding:8px 10px;color:#174e35">${label}</th>
        <td style="padding:8px 10px;color:#142f23;overflow-wrap:anywhere">${escapeHtml(value)}</td>
      </tr>`).join('')}
    </table>
    <p style="margin:20px 0 0;color:#435d4f;font-size:14px;line-height:1.6">The Smart Farm AI team</p>`;
  const footer = `<p style="margin:0;color:#435d4f;font-size:13px;line-height:1.55">Questions about your donation? Reply to this email or contact <a href="mailto:${escapeHtml(contact)}" style="color:#206344">${escapeHtml(contact)}</a>.</p>`;
  return sendEmail(donation.email, { ...brandedMessage({ subject, preview, text, content, footer }), replyTo: contact });
}

module.exports = {
  getMailTransport, verifyEmailTransport, getEmailDeliveryState, sendPasswordResetEmail, passwordResetMessage,
  sendEmailVerification, sendInquiryNotification, sendPartnershipReceipt, sendDonationReceipt
};
