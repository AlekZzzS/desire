const { randomUUID } = require('crypto');
const express = require('express');
const provider = require('../providers/sberProvider');
const store = require('../storage/memoryStore');

const router = express.Router();

router.post('/create', (req, res, next) => {
  try {
    const idempotencyKey = req.get('Idempotency-Key');
    if (!idempotencyKey) {
      return res.status(400).json({ error: 'Idempotency-Key header required' });
    }

    const validation = store.idempotencyValidate(idempotencyKey, req.body);
    if (!validation.ok) {
      return res.status(409).json({
        error: 'Idempotency-Key reuse with different payload',
      });
    }
    if (validation.entry) {
      return res.status(200).json(validation.entry.response);
    }

    const { invoiceId, returnUrl, description } = req.body;
    if (!invoiceId || !returnUrl) {
      return res.status(400).json({ error: 'invoiceId and returnUrl are required' });
    }

    const invoice = store.getInvoice(invoiceId);
    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }
    if (invoice.status !== 'open') {
      return res.status(409).json({ error: `Invoice status ${invoice.status} is not payable` });
    }

    const attemptId = randomUUID();
    const providerPayment = provider.createPayment({
      amountMinor: invoice.amountDueMinor - invoice.amountPaidMinor,
      currency: invoice.currency,
      description: description || `Invoice ${invoice.id}`,
      returnUrl,
      metadata: { invoiceId: invoice.id, orgId: invoice.orgId },
      idempotencyKey,
    });

    const attempt = {
      id: attemptId,
      invoiceId: invoice.id,
      provider: provider.providerName,
      providerPaymentId: providerPayment.providerPaymentId,
      status: providerPayment.status,
      idempotencyKey,
      requestedAmountMinor: providerPayment.amountMinor,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    store.savePaymentAttempt(attempt);

    const response = {
      attemptId,
      provider: provider.providerName,
      providerPaymentId: providerPayment.providerPaymentId,
      confirmationUrl: providerPayment.confirmationUrl,
      status: attempt.status,
      providerRequest: providerPayment.requestPayload,
      providerResponse: providerPayment.responsePayload,
    };

    store.idempotencySet(idempotencyKey, response, req.body);

    return res.status(201).json(response);
  } catch (err) {
    return next(err);
  }
});

router.get('/:attemptId', (req, res) => {
  const attempt = store.getPaymentAttempt(req.params.attemptId);
  if (!attempt) {
    return res.status(404).json({ error: 'Payment attempt not found' });
  }
  return res.json(attempt);
});

module.exports = router;
