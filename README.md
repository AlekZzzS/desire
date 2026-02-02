# SaaS биллинг (пример: Сбер, мок‑провайдер)

Небольшой проект, в котором я показал, как может выглядеть биллинг в SaaS с оплатой через российского провайдера (в примере — Сбер). Платежи не настоящие: интеграция замокана, чтобы было видно форму запросов/ответов, обработку вебхуков и общий поток оплаты.

## Что внутри
- `db/schema.sql`: схема БД с основными таблицами для биллинга.
- `src/`: API‑сервис и мок‑провайдер Сбера.
- `docs/db.md`: пояснение по структуре БД.
- `docs/risks.md`: список практических рисков и подводных камней.

## API
Base URL: `http://localhost:3000`

### Создание попытки оплаты (Сбер, мок)
`POST /api/payments/create`

Headers:
- `Idempotency-Key: <uuid>`

Body:
```json
{
  "invoiceId": "<seeded invoice id>",
  "returnUrl": "https://example.com/return",
  "description": "Опциональное описание"
}
```

Ответ:
```json
{
  "attemptId": "...",
  "provider": "sber",
  "providerPaymentId": "...",
  "confirmationUrl": "https://securepayments.sberbank.ru/payment/merchants/...",
  "status": "pending",
  "providerRequest": { "merchantId": "...", "orderNumber": "...", "amount": "1990.00" },
  "providerResponse": { "orderId": "...", "formUrl": "...", "status": "CREATED" }
}
```

### Статус попытки оплаты
`GET /api/payments/:attemptId`

### Webhook (Сбер, мок)
`POST /api/webhooks/sber`

Header:
- `X-Provider-Signature: <hmac>`

Пример body:
```json
{
  "event": "payment_succeeded",
  "orderId": "<provider payment id>"
}
```

Подпись — `HMAC-SHA256` от raw‑body с использованием `SBER_WEBHOOK_SECRET`. В реальном проекте это обычно секрет из кабинета провайдера.

## Запуск
1) Установка зависимостей: `npm install`
2) Старт: `npm run start`

При старте сервер печатает `invoiceId`, который можно использовать в запросах.

## Если захотите подключить реального провайдера
Этот проект — скелет. Чтобы сделать его рабочим, нужно заменить мок‑модуль на реальную интеграцию и добавить конфиги/ключи. Логика API, обработка вебхуков и структура БД уже подготовлены под такой сценарий.
