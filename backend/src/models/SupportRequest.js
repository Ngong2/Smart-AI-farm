const mongoose = require('mongoose');

const topics = ['General support', 'Farmer onboarding', 'Partnership', 'Technical issue', 'Payment support'];

const partnershipAgreement = new mongoose.Schema({
  version: { type: String, required: true },
  signerName: { type: String, required: true, trim: true, maxlength: 100 },
  acceptedAt: { type: Date, required: true }
}, { _id: false });

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  phone: { type: String, trim: true, maxlength: 40, default: '' },
  gpsLocation: { type: String, trim: true, maxlength: 80, default: '' },
  topic: { type: String, required: true, enum: topics },
  organization: { type: String, trim: true, maxlength: 120 },
  organizationWebsite: { type: String, trim: true, maxlength: 2048 },
  partnershipInterest: { type: String, trim: true, maxlength: 80 },
  partnershipAgreement: { type: partnershipAgreement },
  farmerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  message: { type: String, required: true, trim: true, maxlength: 2000 },
  status: { type: String, enum: ['open', 'resolved'], default: 'open', required: true }
}, { timestamps: true });

schema.index({ status: 1, createdAt: -1, _id: -1 });
schema.index({ farmerId: 1, topic: 1, status: 1 }, {
  unique: true,
  partialFilterExpression: { farmerId: { $type: 'objectId' }, topic: 'Payment support', status: 'open' }
});

module.exports = { SupportRequest: mongoose.model('SupportRequest', schema), topics };
