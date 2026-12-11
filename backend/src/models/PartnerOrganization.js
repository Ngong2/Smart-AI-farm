const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  nameKey: { type: String, required: true, unique: true, select: false },
  description: { type: String, required: true, trim: true, maxlength: 1000 },
  tagline: { type: String, trim: true, maxlength: 120 },
  website: { type: String, maxlength: 2048 },
  logo: { type: String, maxlength: 2048 }
}, { timestamps: true });

module.exports = mongoose.model('PartnerOrganization', schema);
