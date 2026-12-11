const { GoogleGenerativeAI } = require('@google/generative-ai');

const apiKey = process.env.GEMINI_API_KEY?.trim();
const genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;

const getGeminiModel = () => genAI?.getGenerativeModel({
  model: process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
  generationConfig: { responseMimeType: 'application/json' }
}, { timeout: 25000 });

const getGeminiTextModel = getGeminiModel;

module.exports = { getGeminiModel, getGeminiTextModel };
