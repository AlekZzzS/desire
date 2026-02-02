const express = require('express');
const paymentsRouter = require('./routes/payments');
const webhooksRouter = require('./routes/webhooks');

const app = express();

app.get('/health', (_req, res) => res.json({ ok: true }));

app.use('/api/payments', express.json(), paymentsRouter);

// Webhooks need raw body for signature verification
app.use('/api/webhooks', express.raw({ type: 'application/json' }), webhooksRouter);

app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  const message = err.expose ? err.message : 'Internal Server Error';
  res.status(status).json({ error: message });
});

module.exports = app;
