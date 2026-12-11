const CropAnalysis = require('../models/CropAnalysis');
const { getGeminiModel } = require('../config/gemini');
const ImageKit = require('imagekit');
const { readScanHints, buildAssessmentPrompt, normalizeAssessment } = require('../utils/cropAssessment');

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT
});

const analyzeCropDisease = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please upload an image'
      });
    }

    const hints = readScanHints(req.body ?? {});
    if (!hints) {
      return res.status(400).json({ success: false, message: 'Choose a valid crop and plant part, or leave their selection on auto-detect.' });
    }

    const model = getGeminiModel();
    if (!model) {
      return res.status(503).json({ success: false, message: 'The AI crop check is unavailable. Try again later.' });
    }

    let analysis;
    try {
      const result = await model.generateContent([
        buildAssessmentPrompt(hints),
        { inlineData: { data: req.file.buffer.toString('base64'), mimeType: req.file.mimetype } }
      ]);
      const json = result.response.text().match(/\{[\s\S]*\}/)?.[0];
      analysis = json ? JSON.parse(json) : null;
    } catch (error) {
      console.warn('[Crop AI] Request failed:', error.status || error.name);
      return res.status(502).json({ success: false, message: 'The AI crop check is unavailable right now. Try again later.' });
    }

    const report = normalizeAssessment(analysis, hints);
    if (report?.unusable) {
      return res.status(422).json({
        success: false,
        message: 'Use a clear photo of a supported crop. Select the crop and plant part if the affected area is hard to identify.'
      });
    }
    if (!report) {
      return res.status(502).json({ success: false, message: 'AI returned an incomplete crop report. Please try again.' });
    }

    const extension = req.file.mimetype === 'image/png' ? 'png' : 'jpg';
    const uploadedImage = await imagekit.upload({
      file: req.file.buffer,
      fileName: `crop-${Date.now()}.${extension}`,
      folder: '/crop-diseases'
    });

    // Persist to database
    const cropAnalysis = await CropAnalysis.create({
      userId: req.user._id,
      imageUrl: uploadedImage.url,
      imageKitId: uploadedImage.fileId,
      ...report,
      location: req.user.location
    });

    return res.status(201).json({
      success: true,
      data: cropAnalysis
    });

  } catch (error) {
    console.error('[analyzeCropDisease]', error);
    return res.status(500).json({
      success: false,
      message: 'Error analyzing crop image. Please try again.'
    });
  }
};

// ─────────────────────────────────────────────
// CONTROLLER: Update crop analysis
// PUT /api/crop/:id  —  Private
// ─────────────────────────────────────────────
const updateCropAnalysis = async (req, res) => {
  try {
    const analysis = await CropAnalysis.findOne({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!analysis) {
      return res.status(404).json({ success: false, message: 'Analysis not found' });
    }

    if (req.body.cropType)       analysis.cropType = req.body.cropType;
    if (req.body.detectedDisease && req.body.detectedDisease !== analysis.detectedDisease) {
      analysis.detectedDisease = req.body.detectedDisease;
      analysis.issueType = undefined;
      analysis.recommendation.yieldProtection = undefined;
    }
    if (req.body.severity)       analysis.severity = req.body.severity;
    if (req.body.treatment)      analysis.recommendation.treatment = req.body.treatment;
    if (req.body.prevention)     analysis.recommendation.prevention = req.body.prevention;

    const updated = await analysis.save();
    return res.json({ success: true, data: updated });

  } catch (error) {
    console.error('[updateCropAnalysis]', error);
    return res.status(500).json({ success: false, message: 'Error updating analysis' });
  }
};

// ─────────────────────────────────────────────
// CONTROLLER: Delete crop analysis
// DELETE /api/crop/:id  —  Private
// ─────────────────────────────────────────────
const deleteCropAnalysis = async (req, res) => {
  try {
    const analysis = await CropAnalysis.findOne({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!analysis) {
      return res.status(404).json({ success: false, message: 'Analysis not found' });
    }

    if (analysis.imageKitId) {
      await imagekit.deleteFile(analysis.imageKitId);
    }

    await analysis.deleteOne();
    return res.json({ success: true, message: 'Crop analysis deleted successfully' });

  } catch (error) {
    console.error('[deleteCropAnalysis]', error);
    return res.status(500).json({ success: false, message: 'Error deleting analysis' });
  }
};

// ─────────────────────────────────────────────
// CONTROLLER: Get analysis history for user
// GET /api/crop/history  —  Private
// ─────────────────────────────────────────────
const getCropHistory = async (req, res) => {
  try {
    const analyses = await CropAnalysis.find({ userId: req.user._id })
      .sort({ createdAt: -1 });

    return res.json({ success: true, data: analyses });

  } catch (error) {
    console.error('[getCropHistory]', error);
    return res.status(500).json({ success: false, message: 'Error fetching history' });
  }
};

// ─────────────────────────────────────────────
// CONTROLLER: Get single crop analysis
// GET /api/crop/:id  —  Private
// ─────────────────────────────────────────────
const getCropAnalysis = async (req, res) => {
  try {
    const analysis = await CropAnalysis.findOne({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!analysis) {
      return res.status(404).json({ success: false, message: 'Analysis not found' });
    }

    return res.json({ success: true, data: analysis });

  } catch (error) {
    console.error('[getCropAnalysis]', error);
    return res.status(500).json({ success: false, message: 'Error fetching analysis' });
  }
};

module.exports = {
  analyzeCropDisease,
  updateCropAnalysis,
  deleteCropAnalysis,
  getCropHistory,
  getCropAnalysis
};
