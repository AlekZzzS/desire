const express = require('express');
const provider = require('../providers/sberProvider');
const store = require('../storage/memoryStore');

const router = express.Router();

router.post('/sber', (req, res) => {
  const signature = req.get('X-Provider-Signature');
  const rawBody = req.body.toString('utf8');

  if (!signature || !provider.verifyWebhook(rawBody, signature)) {
    return res.status(401).json({ error: 'Invalid webhook signature' });
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch (err) {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }

  const mapped = provider.mapWebhookEvent(event);
  if (mapped.type === 'payment.succeeded') {
    const providerPaymentId = mapped.data.providerPaymentId;
    const attempt = [...store.store.paymentAttempts.values()].find(
      (entry) => entry.providerPaymentId === providerPaymentId
    );

    if (!attempt) {
      return res.status(404).json({ error: 'Payment attempt not found' });
    }

    if (attempt.status !== 'succeeded') {
      attempt.status = 'succeeded';
      attempt.updatedAt = new Date().toISOString();
      store.savePaymentAttempt(attempt);

      const payment = {
        id: require('crypto').randomUUID(),
        invoiceId: attempt.invoiceId,
        attemptId: attempt.id,
        provider: attempt.provider,
        providerPaymentId,
        status: 'succeeded',
        amountMinor: attempt.requestedAmountMinor,
        capturedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };

      store.savePayment(payment);

      const invoice = store.getInvoice(attempt.invoiceId);
      if (invoice) {
        invoice.amountPaidMinor += payment.amountMinor;
        if (invoice.amountPaidMinor >= invoice.amountDueMinor) {
          invoice.status = 'paid';
        }
        store.saveInvoice(invoice);
      }
    }

    return res.json({ ok: true });
  }

  if (mapped.type === 'payment.failed') {
    const providerPaymentId = mapped.data.providerPaymentId;
    const attempt = [...store.store.paymentAttempts.values()].find(
      (entry) => entry.providerPaymentId === providerPaymentId
    );

    if (attempt && attempt.status !== 'failed') {
      attempt.status = 'failed';
      attempt.updatedAt = new Date().toISOString();
      store.savePaymentAttempt(attempt);
    }

    return res.json({ ok: true });
  }

  return res.status(202).json({ ok: true, ignored: true });
});

module.exports = router;
