const axios = require('axios');

const rateUrl = 'https://api.frankfurter.dev/v2/rate/usd/kes';
const cacheDuration = 15 * 60_000;
let cached;
let pending;

async function getUsdToKesRate() {
  if (cached && Date.now() < cached.expiresAt) return cached.rate;

  if (!pending) {
    pending = axios.get(rateUrl, { timeout: 5000, maxRedirects: 0 }).then(({ data }) => {
      if (data?.base !== 'USD' || data.quote !== 'KES' || !Number.isFinite(data.rate) || data.rate <= 0 ||
          typeof data.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data.date)) {
        throw new Error('Invalid USD to KES exchange rate');
      }
      const rate = { rate: data.rate, date: data.date };
      cached = { rate, expiresAt: Date.now() + cacheDuration };
      return rate;
    }).finally(() => { pending = undefined; });
  }
  return pending;
}

module.exports = { getUsdToKesRate };
