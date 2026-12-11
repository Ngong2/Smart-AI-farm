const mongoose = require("mongoose");

const AlertSchema = new mongoose.Schema({
  type: { type: String, required: true },
  date: { type: String, required: true },
  severity: { type: String, enum: ["low", "medium", "high"], required: true },
  message: { type: String, required: true }
}, { _id: false });

const WeatherAdviceSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  location: { type: String, required: true },
  source: { type: String, enum: ['import', 'weatherapi'], immutable: true },
  editedAt: Date,
  fetchedAt: Date,
  observedAt: Date,
  timeZone: String,
  alertsEnabled: Boolean,
  currentWeather: {
    temperature: { type: Number, required: true },
    humidity: { type: Number, required: true },
    description: { type: String, required: true },
    windSpeed: { type: Number, required: true },
    feelsLike: Number,
    airQualityIndex: Number
  },
  forecast: [
    {
      date: String,
      temperature: Number,
      humidity: Number,
      rainfall: Number,
      windSpeed: Number,
      rainChance: Number
    }
  ],
  daily: [new mongoose.Schema({
    date: String,
    high: Number,
    low: Number,
    rainfall: Number,
    rainChance: Number,
    description: String
  }, { _id: false })],
  providerAlerts: [new mongoose.Schema({
    headline: String,
    severity: String,
    areas: String,
    date: String,
    expiresAt: String,
    message: String,
    instructions: String
  }, { _id: false })],
  advice: {
    plantingAdvice: { type: String, default: "" },
    irrigationNeeds: { type: String, default: "" },
    suitableCrops: { type: [String], default: [] },
    weatherRisks: { type: [String], default: [] },
    practicalTips: { type: [String], default: [] },
    alerts: { type: [AlertSchema], default: [] } 
  }
}, { timestamps: true });

WeatherAdviceSchema.index(
  { userId: 1, location: 1, fetchedAt: -1 },
  { unique: true, partialFilterExpression: { source: 'weatherapi' } }
);

WeatherAdviceSchema.query.providerForecast = function providerForecast() {
  return this.where({ source: 'weatherapi', editedAt: { $exists: false } });
};

module.exports = mongoose.model("WeatherAdvice", WeatherAdviceSchema);
