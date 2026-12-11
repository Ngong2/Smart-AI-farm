const User = require('../models/User');
const CropAnalysis = require('../models/CropAnalysis');
const SoilReport = require('../models/SoilReport');
const WeatherAdvice = require('../models/WeatherAdvice');
const AdminMessage = require('../models/AdminMessage');
const { SupportRequest } = require('../models/SupportRequest');
const mongoose = require('mongoose');

const getDateDaysAgo = (days) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
};

const getYieldOutlook = (cropRecords) => {
  const total = cropRecords.length;
  const highSeverity = cropRecords.filter((record) => record.severity === 'High').length;
  const mediumSeverity = cropRecords.filter((record) => record.severity === 'Medium').length;
  const healthy = cropRecords.filter((record) => record.detectedDisease === 'Healthy').length;
  const issueRate = total ? Math.round(((highSeverity + mediumSeverity) / total) * 100) : 0;

  let status = 'Stable';
  if (issueRate >= 50) status = 'At risk';
  else if (issueRate >= 25) status = 'Watch closely';

  return {
    status,
    issueRate,
    healthyRate: total ? Math.round((healthy / total) * 100) : 0,
    highSeverity,
    mediumSeverity
  };
};

const getAdminOverview = async (req, res) => {
  try {
    const thirtyDaysAgo = getDateDaysAgo(30);

    const [
      users,
      cropRecords,
      soilRecords,
      weatherRecords,
      recentMessages,
      usersCount,
      cropCount,
      soilCount,
      recentCropCount,
      recentSoilCount,
      highCropRisk,
      openSupportRequests
    ] = await Promise.all([
      User.find({ role: 'farmer' }).select('name email phone location primaryCrops createdAt').sort({ createdAt: -1 }).limit(15).lean(),
      CropAnalysis.find({}).populate('userId', 'name email location').sort({ createdAt: -1 }).limit(50).lean(),
      SoilReport.find({}).populate('userId', 'name email location').sort({ createdAt: -1 }).limit(50).lean(),
      WeatherAdvice.find({}).providerForecast().select('-advice.alerts -advice.weatherRisks')
        .populate('userId', 'name email location').sort({ createdAt: -1 }).limit(20).lean(),
      AdminMessage.find({}).populate('recipientId', 'name email location').sort({ createdAt: -1 }).limit(10).lean(),
      User.countDocuments({ role: 'farmer' }),
      CropAnalysis.countDocuments(),
      SoilReport.countDocuments(),
      CropAnalysis.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
      SoilReport.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
      CropAnalysis.countDocuments({ severity: 'High' }),
      SupportRequest.countDocuments({ status: 'open' })
    ]);

    res.json({
      success: true,
      data: {
        summary: {
          users: usersCount,
          cropDetections: cropCount,
          soilDetections: soilCount,
          recentCropDetections: recentCropCount,
          recentSoilDetections: recentSoilCount,
          highCropRisk,
          openSupportRequests
        },
        yieldOutlook: getYieldOutlook(cropRecords),
        users,
        cropRecords: cropRecords.slice(0, 8),
        soilRecords: soilRecords.slice(0, 8),
        weatherRecords: weatherRecords.slice(0, 6),
        recentMessages
      }
    });
  } catch (error) {
    console.error('[getAdminOverview]', error);
    res.status(500).json({ success: false, message: 'Failed to load admin overview' });
  }
};

const getAdminUsers = async (req, res) => {
  try {
    const users = await User
      .find({ role: 'farmer' })
      .select('name email phone location farmSize primaryCrops createdAt')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, count: users.length, data: users });
  } catch (error) {
    console.error('[getAdminUsers]', error);
    res.status(500).json({ success: false, message: 'Failed to load users' });
  }
};

const sendAdminMessage = async (req, res) => {
  try {
    const { targetType, recipientId, category = 'general' } = req.body || {};
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

    if (!['all', 'user'].includes(targetType)) {
      return res.status(400).json({ success: false, message: 'targetType must be all or user' });
    }

    if (!subject || subject.length > 120 || !message || message.length > 1000) {
      return res.status(400).json({ success: false, message: 'Enter a subject and a message of up to 1,000 characters.' });
    }

    if (!AdminMessage.schema.path('category').enumValues.includes(category)) {
      return res.status(400).json({ success: false, message: 'Choose a valid announcement category.' });
    }

    if (targetType === 'user') {
      const recipient = mongoose.isObjectIdOrHexString(recipientId)
        && await User.exists({ _id: recipientId, role: 'farmer' });
      if (!recipient) {
        return res.status(404).json({ success: false, message: 'Recipient user not found' });
      }
    }

    const adminMessage = await AdminMessage.create({
      senderId: req.user._id,
      targetType,
      recipientId: targetType === 'user' ? recipientId : undefined,
      subject,
      message,
      category: category || 'general'
    });

    res.status(201).json({
      success: true,
      data: adminMessage,
      message: targetType === 'all'
        ? 'Message saved for all users'
        : 'Message saved for selected user'
    });
  } catch (error) {
    console.error('[sendAdminMessage]', error);
    res.status(500).json({ success: false, message: 'Failed to send admin message' });
  }
};

module.exports = {
  getAdminOverview,
  getAdminUsers,
  sendAdminMessage
};
