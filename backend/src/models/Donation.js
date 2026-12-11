const mongoose = require('mongoose');

const donationSchema = new mongoose.Schema({
  reference: { type: String, required: true, unique: true, immutable: true },
  requestHash: { type: String, required: true, unique: true, immutable: true, select: false },
  amount: { type: Number, required: true, immutable: true },
  currency: { type: String, enum: ['KES', 'USD'], default: 'KES', immutable: true },
  chargeAmount: { type: Number, immutable: true },
  chargeCurrency: { type: String, enum: ['KES', 'USD'], immutable: true },
  method: { type: String, enum: ['mpesa', 'card'], required: true, immutable: true },
  email: { type: String, required: true, immutable: true },
  phone: { type: String, immutable: true },
  production: { type: Boolean, required: true, immutable: true },
  status: { type: String, enum: ['pending', 'paid'], default: 'pending', required: true },
  receipt: String,
  paidAt: Date,
  receiptEmailDueAt: Date,
  receiptEmailAttempts: Number,
  receiptEmailSentAt: Date,
  receiptEmailFailedAt: Date,
  lastCheckedAt: Date
}, { timestamps: true });

donationSchema.index({ receiptEmailDueAt: 1 }, { sparse: true });

module.exports = mongoose.model('Donation', donationSchema);
