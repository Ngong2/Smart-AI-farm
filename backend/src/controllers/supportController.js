const mongoose = require('mongoose');
const { body: validateBody } = require('express-validator');
const { SupportRequest, topics } = require('../models/SupportRequest');
const { sendInquiryNotification, sendPartnershipReceipt } = require('../utils/email');
const { partnershipTerms } = require('../config/partnershipTerms');

const limits = { name: 100, email: 254, phone: 40, gpsLocation: 80, topic: 40, message: 2000 };
const partnershipLimits = { name: limits.name, email: limits.email, organization: 120, partnershipInterest: 80, message: limits.message };
const statuses = ['open', 'resolved'];
const trim = (value) => typeof value === 'string' ? value.trim() : '';
const normalizeName = (value) => trim(value).replace(/\s+/g, ' ');

async function saveRequest(res, body, fields, { topic, metadata, invalidMessage, successMessage }) {
  const data = Object.fromEntries(Object.keys(fields).map((key) => [
    key, trim(body?.[key])
  ]));
  if (topic) data.topic = topic;
  const tooLong = Object.entries(fields).some(([key, limit]) => data[key].length > limit);
  const email = await validateBody('email').isEmail().run({ body: data });
  if (tooLong || !data.name || !email.isEmpty() || !topics.includes(data.topic) || !data.message) {
    return res.status(400).json({ success: false, message: invalidMessage });
  }

  const request = await SupportRequest.create({ ...data, ...metadata });
  const deliveries = [sendInquiryNotification(request)];
  if (topic === 'Partnership') deliveries.push(sendPartnershipReceipt(request, partnershipTerms));
  const [notification, receipt] = await Promise.allSettled(deliveries);
  if (notification.status === 'rejected') {
    console.warn('Could not email support request', String(request._id), notification.reason?.code || 'mail unavailable');
  }
  if (receipt?.status === 'rejected') {
    console.warn('Could not email the partnership acknowledgment', String(request._id), receipt.reason?.code || 'mail unavailable');
  }
  const receiptEmailSent = receipt?.status === 'fulfilled';
  const receiptMessage = receiptEmailSent
    ? ' The agreement and your signature were emailed to you.'
    : ' The signed copy could not be emailed. Contact the team for your copy.';
  return res.status(201).json({ success: true, message: successMessage + (receipt ? receiptMessage : ''),
    ...(receipt ? { receiptEmailSent } : {}) });
}

function createSupportRequest(req, res) {
  if (trim(req.body?.topic) === 'Partnership') {
    return res.status(400).json({ success: false, message: 'Open the Partnerships page to review the agreement and submit an inquiry.' });
  }
  return saveRequest(res, req.body, limits, {
    invalidMessage: 'Enter your name, a valid email, a topic, and a message of up to 2,000 characters.',
    successMessage: 'Your request was sent to the Smart Farm AI team.'
  });
}

function getPartnershipTerms(req, res) {
  return res.set('Cache-Control', 'no-store').json({ success: true, data: partnershipTerms });
}

function parseWebsite(value) {
  const website = trim(value);
  if (!website || website.length > 2048) return null;
  try {
    const url = new URL(website);
    if (['https:', 'http:'].includes(url.protocol) && url.hostname && !url.username && !url.password && url.href.length <= 2048) {
      return url.href;
    }
  } catch {
    return null;
  }
  return null;
}

function createPartnershipInquiry(req, res) {
  const body = req.body || {};
  const { agreement } = body;
  const signerName = normalizeName(agreement?.signerName);
  if (agreement?.accepted !== true || !signerName || signerName.length > limits.name) {
    return res.status(400).json({ success: false, message: 'Accept the agreement and enter your full name as your signature.' });
  }
  if (agreement.version !== partnershipTerms.version) {
    return res.status(409).json({ success: false, code: 'PARTNERSHIP_TERMS_UPDATED',
      message: 'The partnership document has changed. Review and sign the current version before sending your inquiry.' });
  }
  if (signerName !== normalizeName(body.name)) {
    return res.status(400).json({ success: false, message: 'The inquiry name must match the name used to sign the agreement.' });
  }

  const organizationWebsite = parseWebsite(body.organizationWebsite);
  if (!trim(body.organization) || !trim(body.partnershipInterest) || !organizationWebsite) {
    return res.status(400).json({ success: false, message: 'Enter your organization, a valid website URL, and an area of interest.' });
  }

  return saveRequest(res, { ...body, name: signerName }, partnershipLimits, {
    topic: 'Partnership',
    metadata: { organizationWebsite, partnershipAgreement: { version: partnershipTerms.version, signerName, acceptedAt: new Date() } },
    invalidMessage: 'Enter a valid email and a proposal of up to 2,000 characters. Check the length of the organization and interest fields.',
    successMessage: 'Your partnership inquiry was sent to the Smart Farm AI team.'
  });
}

const getSupportRequests = async (req, res) => {
  const status = req.query.status || 'open';
  const { topic } = req.query;
  const page = Number(req.query.page ?? 1);
  if (!statuses.includes(status) || (topic !== undefined && !topics.includes(topic)) || !Number.isSafeInteger(page) || page < 1 || page > 1000000) {
    return res.status(400).json({ success: false, message: 'Invalid inbox filter.' });
  }
  const limit = 20;
  const requests = await SupportRequest.find({ status, ...(topic ? { topic } : {}) }).select('-__v')
    .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit + 1).lean();
  return res.json({ success: true, data: requests.slice(0, limit), hasMore: requests.length > limit });
};

const updateSupportRequest = async (req, res) => {
  const { status } = req.body || {};
  if (!statuses.includes(status)) {
    return res.status(400).json({ success: false, message: 'Choose a valid request status.' });
  }
  const notFound = () => res.status(404).json({ success: false, message: 'Support request not found.' });
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return notFound();
  let request;
  try {
    request = await SupportRequest.findByIdAndUpdate(req.params.id, { $set: { status } }, {
      returnDocument: 'after', runValidators: true
    }).select('-__v');
  } catch (error) {
    if (error.code !== 11000 || status !== 'open') throw error;
    return res.status(409).json({ success: false, message: 'This farmer already has an open payment support request.' });
  }
  if (!request) return notFound();
  return res.json({ success: true, data: request });
};

module.exports = { createSupportRequest, getPartnershipTerms, createPartnershipInquiry, getSupportRequests, updateSupportRequest };
