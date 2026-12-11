const flutterwave = require('../utils/flutterwave');

function getPaymentSettings(env = process.env) {
  const liveOnly = env.NODE_ENV === 'production';
  const paused = env.PAYMENTS_PAUSED?.trim().toLowerCase() === 'true';
  const config = flutterwave.getFlutterwaveConfig(env);
  const sandbox = config?.production === false;
  const available = Boolean(config && !paused && (!liveOnly || config.production));
  const method = { available, sandbox: available && sandbox, gateway: available ? 'flutterwave' : null };

  return {
    config,
    checkoutConfig: available ? config : null,
    checkout: { available, sandbox: available && sandbox, paused },
    readiness: {
      liveOnly,
      paused,
      methods: { mpesa: { ...method, currency: 'KES' }, card: { ...method, currency: 'USD' } },
      providers: {
        flutterwave: {
          mode: config ? (sandbox ? 'sandbox' : 'live') : 'unconfigured',
          missingSettings: ['FLUTTERWAVE_PUBLIC_KEY', 'FLUTTERWAVE_SECRET_KEY'].filter((name) => !env[name]?.trim()),
          webhookSecretPresent: Boolean(config?.webhookSecret),
          webhookPath: flutterwave.webhookPath
        }
      }
    }
  };
}

module.exports = { getPaymentSettings };
