let sdk;

function loadCheckout() {
  if (window.FlutterwaveCheckout) return Promise.resolve();
  if (!sdk) {
    sdk = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const fail = () => {
        clearTimeout(timeout);
        script.remove();
        reject(new Error('Could not open Flutterwave checkout. Try again.'));
      };
      const timeout = setTimeout(fail, 15000);
      script.src = 'https://checkout.flutterwave.com/v3.js';
      script.async = true;
      script.onerror = fail;
      script.onload = () => {
        clearTimeout(timeout);
        if (window.FlutterwaveCheckout) resolve();
        else fail();
      };
      document.head.appendChild(script);
    }).catch((error) => {
      sdk = undefined;
      throw error;
    });
  }
  return sdk;
}

export async function openFlutterwaveCheckout(payment, customer, onUpdate) {
  await loadCheckout();
  const { publicKey, phone } = payment.flutterwaveCheckout;
  const { amount, currency } = payment.charge || payment;
  const modal = window.FlutterwaveCheckout({
    public_key: publicKey,
    tx_ref: payment.reference,
    amount,
    currency,
    payment_options: payment.method,
    customer: { email: customer.email, name: customer.name, ...(phone ? { phone_number: `+${phone}` } : {}) },
    customizations: { title: 'Smart Farm AI', description: 'One-time donation' },
    callback: () => {
      modal?.close();
      onUpdate();
    },
    onclose: onUpdate
  });
}
