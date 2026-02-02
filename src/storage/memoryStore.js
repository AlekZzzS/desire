const { randomUUID, createHash } = require('crypto');

const store = {
  organizations: new Map(),
  invoices: new Map(),
  paymentAttempts: new Map(),
  payments: new Map(),
  idempotency: new Map(),
};

function seed() {
  const orgId = randomUUID();
  store.organizations.set(orgId, { id: orgId, name: 'Demo Org', status: 'active' });

  const invoiceId = randomUUID();
  store.invoices.set(invoiceId, {
    id: invoiceId,
    orgId,
    status: 'open',
    currency: 'RUB',
    amountDueMinor: 199000,
    amountPaidMinor: 0,
  });

  return { orgId, invoiceId };
}

function getInvoice(id) {
  return store.invoices.get(id);
}

function saveInvoice(invoice) {
  store.invoices.set(invoice.id, invoice);
}

function savePaymentAttempt(attempt) {
  store.paymentAttempts.set(attempt.id, attempt);
}

function getPaymentAttempt(id) {
  return store.paymentAttempts.get(id);
}

function savePayment(payment) {
  store.payments.set(payment.id, payment);
}

function getPaymentByProviderId(providerPaymentId) {
  for (const payment of store.payments.values()) {
    if (payment.providerPaymentId === providerPaymentId) return payment;
  }
  return null;
}

function idempotencyGet(key) {
  return store.idempotency.get(key) || null;
}

function idempotencySet(key, response, requestBody) {
  const hash = createHash('sha256').update(JSON.stringify(requestBody)).digest('hex');
  store.idempotency.set(key, { response, requestHash: hash, createdAt: new Date().toISOString() });
}

function idempotencyValidate(key, requestBody) {
  const entry = idempotencyGet(key);
  if (!entry) return { ok: true, entry: null };
  const hash = createHash('sha256').update(JSON.stringify(requestBody)).digest('hex');
  if (entry.requestHash !== hash) {
    return { ok: false, entry };
  }
  return { ok: true, entry };
}

module.exports = {
  store,
  seed,
  getInvoice,
  saveInvoice,
  savePaymentAttempt,
  getPaymentAttempt,
  savePayment,
  getPaymentByProviderId,
  idempotencyGet,
  idempotencySet,
  idempotencyValidate,
};
