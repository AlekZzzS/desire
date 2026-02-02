const { randomUUID, createHmac } = require('crypto');

const providerName = 'sber';
const webhookSecret = process.env.SBER_WEBHOOK_SECRET || 'dev_sber_secret';
const merchantId = process.env.SBER_MERCHANT_ID || 'demo-merchant';

// Mocked Sber payment creation payload/response shape (non-working example)
function createPayment({ amountMinor, currency, description, returnUrl, metadata, idempotencyKey }) {
  const providerPaymentId = randomUUID();
  const amount = (amountMinor / 100).toFixed(2);

  const requestPayload = {
    merchantId,
    orderNumber: metadata.invoiceId,
    amount,
    currency,
    description,
    returnUrl,
    failUrl: returnUrl,
    clientIp: metadata.clientIp || '127.0.0.1',
  };

  const responsePayload = {
    orderId: providerPaymentId,
    formUrl: `https://securepayments.sberbank.ru/payment/merchants/${merchantId}/pay/${providerPaymentId}`,
    status: 'CREATED',
  };

  return {
    provider: providerName,
    providerPaymentId,
    status: 'pending',
    confirmationUrl: responsePayload.formUrl,
    amountMinor,
    currency,
    description,
    returnUrl,
    metadata,
    idempotencyKey,
    requestPayload,
    responsePayload,
  };
}

function signWebhook(body) {
  return createHmac('sha256', webhookSecret).update(body).digest('hex');
}

function verifyWebhook(rawBody, signature) {
  const expected = signWebhook(rawBody);
  return expected === signature;
}

function mapWebhookEvent(event) {
  if (event.event === 'payment_succeeded') {
    return {
      type: 'payment.succeeded',
      data: { providerPaymentId: event.orderId },
    };
  }
  if (event.event === 'payment_failed') {
    return {
      type: 'payment.failed',
      data: { providerPaymentId: event.orderId },
    };
  }
  return { type: 'ignored', data: event };
}

module.exports = {
  providerName,
  webhookSecret,
  createPayment,
  verifyWebhook,
  signWebhook,
  mapWebhookEvent,
};
