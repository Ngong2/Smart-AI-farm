const CropAnalysis = require('../models/CropAnalysis');
const SoilReport = require('../models/SoilReport');
const WeatherAdvice = require('../models/WeatherAdvice');
const AdminMessage = require('../models/AdminMessage');
const AdminMessageRead = require('../models/AdminMessageRead');
const mongoose = require('mongoose');

const getWeatherSummary = (record) => {
  if (!record) return null;
  const forecast = record?.forecast || [];
  const rainfall = forecast.map((hour) => hour.rainfall).filter(Number.isFinite);
  const rainfallTotal = rainfall.length ? rainfall.reduce((sum, rain) => sum + rain, 0) : null;
  const forecastEndsAt = forecast.at(-1)?.date;

  return {
    location: record.location,
    recordedAt: record.createdAt,
    forecastEndsAt,
    isCurrent: Date.parse(forecastEndsAt) + 3600000 > Date.now(),
    rainfallTotal
  };
};

const farmerMessageFilter = (userId) => ({
  $or: [{ targetType: 'all' }, { targetType: 'user', recipientId: userId }]
});

const getFarmerOverview = async (req, res) => {
  try {
    const userId = req.user._id;
    const soilHistoryFilter = SoilReport.farmerHistoryFilter(userId);

    const [
      cropRecords,
      soilRecords,
      weatherRecords,
      droughtWarnings,
      messages,
      cropDetections,
      soilDetections,
      weatherUpdates
    ] = await Promise.all([
      CropAnalysis.find({ userId }).sort({ createdAt: -1 }).limit(20).lean(),
      SoilReport.find(soilHistoryFilter).sort({ createdAt: -1, _id: -1 }).limit(6).lean(),
      WeatherAdvice.find({ userId }).providerForecast().select('-advice.alerts -advice.weatherRisks')
        .sort({ createdAt: -1 }).limit(4).lean(),
      AdminMessage.find({ ...farmerMessageFilter(userId), category: 'drought' }).select('subject message category createdAt')
        .sort({ createdAt: -1 }).limit(25).lean(),
      AdminMessage.find({ ...farmerMessageFilter(userId), category: { $ne: 'drought' } }).select('subject message category createdAt')
        .sort({ createdAt: -1 }).limit(25).lean(),
      CropAnalysis.countDocuments({ userId }),
      SoilReport.countDocuments(soilHistoryFilter),
      WeatherAdvice.countDocuments({ userId })
    ]);

    const weatherSummary = getWeatherSummary(weatherRecords[0]);
    const recentMessages = [...droughtWarnings, ...messages];
    const reads = await AdminMessageRead.find({
      userId, messageId: { $in: recentMessages.map((message) => message._id) }
    }).select('messageId -_id').lean();
    const readIds = new Set(reads.map(({ messageId }) => String(messageId)));
    const inbox = recentMessages.map((message) => ({ ...message, read: readIds.has(String(message._id)) }));

    res.json({
      success: true,
      data: {
        summary: {
          cropDetections,
          soilDetections,
          weatherUpdates,
          unreadDroughtWarnings: inbox.filter((message) => message.category === 'drought' && !message.read).length,
          unreadMessages: inbox.filter((message) => !message.read).length
        },
        weatherSummary,
        cropRecords: cropRecords.slice(0, 6),
        soilRecords,
        weatherRecords: weatherRecords.slice(0, 4),
        messages: inbox
      }
    });
  } catch (error) {
    console.error('[getFarmerOverview]', error);
    res.status(500).json({ success: false, message: 'Failed to load farmer dashboard' });
  }
};

const markMessageRead = async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id;
  if (!mongoose.isObjectIdOrHexString(id) || !await AdminMessage.exists({ _id: id, ...farmerMessageFilter(userId) })) {
    return res.status(404).json({ success: false, message: 'Announcement not found.' });
  }

  try {
    await AdminMessageRead.updateOne({ userId, messageId: id }, { $setOnInsert: { userId, messageId: id } }, { upsert: true });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  return res.status(204).end();
};

module.exports = {
  getFarmerOverview,
  markMessageRead
};
