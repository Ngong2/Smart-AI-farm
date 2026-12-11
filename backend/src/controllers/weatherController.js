const mongoose = require('mongoose');
const { getForecast, getCoveredForecast, getOfficialAlerts, locations } = require('../utils/weatherApi');
const WeatherAdvice = require('../models/WeatherAdvice');
const reportMaxTimeMs = 2000;

function getPoint(req) {
  const { latitude, longitude, town } = req.query;
  if (town != null) {
    if (typeof town === 'string' && Object.hasOwn(locations, town)) return locations[town];
    return { status: 400, message: 'Choose Kakuma or Lodwar for a town forecast.' };
  }
  if (latitude != null || longitude != null) {
    const lat = typeof latitude === 'string' && latitude.trim() !== '' ? Number(latitude) : NaN;
    const lng = typeof longitude === 'string' && longitude.trim() !== '' ? Number(longitude) : NaN;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return { status: 400, message: 'Coordinates are invalid. Try using your device location again.' };
    }
    const roundedLat = lat.toFixed(2);
    const roundedLng = lng.toFixed(2);
    return { lat: Number(roundedLat), lng: Number(roundedLng), name: 'Near ' + roundedLat + '°, ' + roundedLng + '°' };
  }
  const townName = req.user.location?.trim().match(/^(Kakuma|Lodwar)\b/i)?.[0].toLowerCase();
  return locations[townName] || {
    status: 422,
    message: 'Choose Kakuma or Lodwar, or use your device location to get a forecast.'
  };
}

const unavailable = (res) =>
  res.status(503).json({ success: false, message: 'Weather is temporarily unavailable. Try again in a few minutes.' });

async function getWeatherForecast(req, res) {
  const point = getPoint(req);
  if (point.status) return res.status(point.status).json({ success: false, message: point.message });
  try {
    const snapshot = await getForecast(point.lat, point.lng);
    return res.json({ success: true, data: { ...snapshot, location: point.name } });
  } catch {
    return unavailable(res);
  }
}

async function getRegionalWeather(req, res) {
  const towns = await Promise.all(Object.entries(locations).map(async ([town, point]) => {
    try {
      const { forecast, ...snapshot } = await getForecast(point.lat, point.lng);
      return { town, location: point.name, ...snapshot };
    } catch {
      return { town, location: point.name, unavailable: true };
    }
  }));
  return res.json({ success: true, data: towns });
}

async function getWeatherAdvice(req, res) {
  const point = getPoint(req);
  if (point.status) return res.status(point.status).json({ success: false, message: point.message });

  const filter = { userId: req.user._id, location: point.name };
  let snapshot;
  try {
    snapshot = await getForecast(point.lat, point.lng);
  } catch {
    try {
      const cached = await WeatherAdvice.findOne(filter).providerForecast().select('-advice')
        .sort({ fetchedAt: -1 }).maxTimeMS(reportMaxTimeMs).lean();
      const saved = getCoveredForecast(cached);
      if (saved) return res.json({ success: true, data: { ...saved, savedForecast: true } });
    } catch (error) {
      console.warn('Weather report lookup failed:', error.name);
    }
    return unavailable(res);
  }

  const data = { ...snapshot, location: point.name };
  if (data.savedForecast) return res.json({ success: true, data });

  const identity = { ...filter, source: data.source, fetchedAt: data.fetchedAt };
  try {
    const record = await WeatherAdvice.findOneAndUpdate(identity, { $setOnInsert: data }, {
      returnDocument: 'after', upsert: true, runValidators: true
    }).select('-advice').maxTimeMS(reportMaxTimeMs).lean();
    if (record && !record.editedAt) return res.json({ success: true, data: record });
  } catch (error) {
    console.warn('Weather report save failed:', error.name);
  }
  return res.json({ success: true, data });
}

async function getWeatherAlerts(req, res) {
  const record = await WeatherAdvice.findOne({ userId: req.user._id }).providerForecast().sort({ fetchedAt: -1 }).lean();
  const snapshot = getCoveredForecast(record);
  const providerAlerts = snapshot?.providerAlerts || [];
  return res.json({
    success: true,
    data: { location: record?.location || req.user.location, totalAlerts: providerAlerts.length, alerts: providerAlerts, providerAlerts }
  });
}

async function getOfficialWeatherAlerts(req, res) {
  const point = getPoint(req);
  if (point.status) return res.status(point.status).json({ success: false, message: point.message });
  try {
    const { alertsEnabled, alerts } = await getOfficialAlerts(point.lat, point.lng);
    return res.json({
      success: true,
      data: { location: point.name, alertsEnabled, totalAlerts: alerts.length, alerts }
    });
  } catch {
    return res.status(503).json({
      success: false,
      message: 'Official weather alerts are temporarily unavailable for this location.'
    });
  }
}

async function updateWeatherAdvice(req, res) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Weather advice not found' });
  }
  try {
    const record = await WeatherAdvice.findOne({ _id: req.params.id, userId: req.user._id });
    if (!record) return res.status(404).json({ success: false, message: 'Weather advice not found' });

    const { advice, currentWeather, forecast } = req.body;
    if (advice) record.advice = { ...record.advice.toObject(), ...advice };
    if (currentWeather) record.currentWeather = currentWeather;
    if (forecast) record.forecast = forecast;
    if (advice || currentWeather || forecast) record.editedAt = new Date();
    return res.json({ success: true, data: await record.save() });
  } catch {
    return res.status(500).json({ success: false, message: 'Error updating advice' });
  }
}

async function deleteWeatherAdvice(req, res) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Weather advice not found' });
  }
  try {
    const result = await WeatherAdvice.deleteOne({ _id: req.params.id, userId: req.user._id });
    if (!result.deletedCount) return res.status(404).json({ success: false, message: 'Weather advice not found' });
    return res.json({ success: true, message: 'Weather advice deleted' });
  } catch {
    return res.status(500).json({ success: false, message: 'Error deleting advice' });
  }
}

module.exports = {
  getWeatherForecast,
  getRegionalWeather,
  getWeatherAdvice,
  getWeatherAlerts,
  getOfficialWeatherAlerts,
  updateWeatherAdvice,
  deleteWeatherAdvice
};
