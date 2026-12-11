const crypto = require('node:crypto');
const User = require('../models/User');
const { getMailTransport, verifyEmailTransport, sendEmailVerification } = require('../utils/email');

const cooldown = 60 * 1000;
const lifetime = 10 * 60 * 1000;
const maxAttempts = 5;
let deliveryCheck;
const fields = [
  'emailVerificationTarget',
  'emailVerificationTokenHash',
  'emailVerificationCodeHash',
  'emailVerificationNonce',
  'emailVerificationAttempts',
  'emailVerificationExpires',
  'emailVerificationSentAt'
];
const projection = fields.map((field) => '+' + field).join(' ');
const clearFields = Object.fromEntries(fields.map((field) => [field, '']));
const hashCode = (code, nonce) => crypto.createHmac('sha256', process.env.JWT_SECRET)
  .update('email-verification:' + nonce + ':' + code).digest('hex');

function readEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';
}

function inactiveCode(res) {
  return res.status(400).json({ success: false, message: 'This code is unavailable or has expired. Request a new code.' });
}

function exhaustedCode(res) {
  return res.status(429).json({ success: false, message: 'Too many incorrect attempts. Request a new verification code.' });
}

async function startEmailVerification(user, targetEmail) {
  const now = new Date();
  const code = crypto.randomInt(1000000).toString().padStart(6, '0');
  const nonce = crypto.randomBytes(16).toString('hex');
  const previous = await User.findOneAndUpdate(
    {
      _id: user._id,
      email: user.email,
      emailVerified: user.emailVerified === false ? false : { $ne: false },
      $or: [
        { emailVerificationCodeHash: { $exists: false } },
        { emailVerificationSentAt: { $exists: false } },
        { emailVerificationSentAt: { $lte: new Date(+now - cooldown) } }
      ]
    },
    {
      $set: {
        emailVerificationTarget: targetEmail,
        emailVerificationCodeHash: hashCode(code, nonce),
        emailVerificationNonce: nonce,
        emailVerificationAttempts: 0,
        emailVerificationExpires: new Date(+now + lifetime),
        emailVerificationSentAt: now
      },
      $unset: { emailVerificationTokenHash: '' }
    },
    { returnDocument: 'before' }
  ).select(projection);

  if (!previous) return false;

  try {
    await sendEmailVerification(targetEmail, code);
    return true;
  } catch (error) {
    // Keep the previous code usable if delivery fails and this attempt is still current.
    const restore = {};
    const remove = {};
    for (const field of fields) {
      if (previous[field] == null) remove[field] = '';
      else restore[field] = previous[field];
    }
    await User.updateOne(
      { _id: user._id, emailVerificationNonce: nonce },
      { ...(Object.keys(restore).length && { $set: restore }), ...(Object.keys(remove).length && { $unset: remove }) }
    );
    throw error;
  }
}

function logDeliveryFailure(error) {
  console.error('[emailVerification] Delivery failed:', error.code || error.name);
}

async function checkDelivery() {
  let transport;
  try {
    transport = getMailTransport();
    await verifyEmailTransport(transport);
    return { available: true, transport };
  } catch (error) {
    const code = error.code || error.name;
    const errorCode = typeof code === 'string' && /^[A-Z][A-Z_0-9]*(?: \([a-z_]+\))?$/i.test(code)
      ? code : 'MAIL_CONNECTION_FAILED';
    return { available: false, transport, errorCode };
  }
}

async function getEmailDeliveryStatus(req, res) {
  const now = Date.now();
  if (!deliveryCheck || deliveryCheck.expires <= now) {
    deliveryCheck = { expires: now + 60 * 1000, result: checkDelivery() };
  }
  const result = await deliveryCheck.result;
  res.set('Cache-Control', 'no-store');
  return res.status(result.available ? 200 : 503).json(result);
}

async function verifyEmail(req, res) {
  const email = readEmail(req.body?.email);
  const code = req.body?.code;
  if (!email || typeof code !== 'string' || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ success: false, message: 'Enter your email address and the 6-digit verification code.' });
  }

  try {
    const active = {
      role: 'farmer',
      emailVerificationTarget: email,
      emailVerificationCodeHash: { $exists: true },
      emailVerificationExpires: { $gt: new Date() }
    };
    const user = await User.findOne({ ...active, email, emailVerified: false }).select(projection) ||
      await User.findOne({ ...active, email: { $ne: email }, emailVerified: { $ne: false } })
        .sort({ emailVerificationSentAt: -1 }).select(projection);
    if (!user?.emailVerificationNonce) return inactiveCode(res);
    if (user.emailVerificationAttempts >= maxAttempts) return exhaustedCode(res);

    const attempt = {
      _id: user._id,
      email: user.email,
      emailVerificationTarget: email,
      emailVerificationNonce: user.emailVerificationNonce,
      emailVerificationExpires: { $gt: new Date() },
      emailVerificationAttempts: { $lt: maxAttempts }
    };
    const expected = Buffer.from(user.emailVerificationCodeHash, 'hex');
    const submitted = Buffer.from(hashCode(code, user.emailVerificationNonce), 'hex');
    if (expected.length !== submitted.length || !crypto.timingSafeEqual(expected, submitted)) {
      const updated = await User.findOneAndUpdate(attempt, { $inc: { emailVerificationAttempts: 1 } }, { returnDocument: 'after' })
        .select('+emailVerificationAttempts');
      if (!updated) return inactiveCode(res);
      if (updated.emailVerificationAttempts >= maxAttempts) return exhaustedCode(res);
      return res.status(400).json({ success: false, message: 'That code is incorrect. Use the most recent code from your email.' });
    }

    const result = await User.updateOne(attempt, {
      $set: { email, emailVerified: true },
      $unset: {
        ...clearFields,
        ...(email !== user.email && { passwordResetTokenHash: '', passwordResetExpires: '', passwordResetDelivery: '' })
      }
    }, { runValidators: true });
    if (result.modifiedCount !== 1) return inactiveCode(res);

    return res.json({ success: true, email, message: 'Your email address is verified. You can sign in.' });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'This email is already used by another account.' });
    }
    console.error('[verifyEmail]', error.code || error.name);
    return res.status(500).json({ success: false, message: 'Could not verify your email right now. Please try again.' });
  }
}

async function resendVerificationEmail(req, res) {
  const email = readEmail(req.body?.email);
  if (!email) return res.status(400).json({ success: false, message: 'Enter a valid email address.' });

  try {
    const user = await User.findOne({ email, role: 'farmer', emailVerified: false }) ||
      await User.findOne({
        emailVerificationTarget: email,
        email: { $ne: email },
        role: 'farmer',
        emailVerified: { $ne: false }
      }).sort({ emailVerificationSentAt: -1 });
    if (user) await startEmailVerification(user, email);
  } catch (error) {
    logDeliveryFailure(error);
    return res.status(503).json({
      success: false,
      message: 'We couldn’t send a verification email right now. Please try again later.'
    });
  }
  return res.status(202).json({
    success: true,
    message: 'If this address is awaiting verification, look for the latest code in your inbox or spam folder.'
  });
}

module.exports = { startEmailVerification, logDeliveryFailure, getEmailDeliveryStatus, verifyEmail, resendVerificationEmail };
