const mongoose = require('mongoose');
const { PLANT_PARTS, ISSUE_TYPES } = require('../utils/cropAssessment');

const cropAnalysisSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  imageUrl: {
    type: String,
    required() { return this.source !== 'import'; }
  },
  source: { type: String, enum: ['import'], immutable: true },
  imageKitId: {
    type: String
  },
  cropType: {
    type: String,
    required: true
  },
  plantPart: { type: String, enum: PLANT_PARTS },
  issueType: { type: String, enum: ISSUE_TYPES },
  observations: { type: String, maxlength: 1200 },
  detectedDisease: {
    type: String,
    required: true
  },
  severity: {
    type: String,
    enum: ['Low', 'Medium', 'High', 'None'],
    required: true
  },
  confidence: {
    type: Number,
    min: 0,
    max: 100
  },
  recommendation: {
    treatment: String,
    prevention: String,
    organicMethods: String,
    yieldProtection: { type: String, maxlength: 1200 }
  },
  location: {
    type: String
  },
  status: {
    type: String,
    enum: ['pending', 'completed', 'failed'],
    default: 'completed'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Index for faster queries
cropAnalysisSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('CropAnalysis', cropAnalysisSchema);
