# PART 18 — API Design

## 18.1 Example Endpoint Set [ILLUSTRATIVE — generic, fictional API design for learning purposes]

```text
POST   /v1/payments
GET    /v1/payments/{id}
GET    /v1/payments/{id}/status
POST   /v1/payments/{id}/refund
POST   /v1/webhooks
GET    /v1/settlements
GET    /v1/reconciliation
```

## 18.2 One Endpoint, Fully Specified

**`POST /v1/payments`**

*Purpose:* Initiate a new payment for an existing order.

*Request headers:*
```text
Authorization: Bearer <api_key>
Idempotency-Key: <client-generated unique string>
Content-Type: application/json
```

*Request body [ILLUSTRATIVE]:*
```json
{
  "order_id": "order_a1b2c3",
  "amount": 99900,
  "currency": "INR",
  "method": "upi",
  "vpa": "customer@examplebank"
}
```
*(Note: `amount` is in paise — the smallest currency unit — as an integer, never a decimal, per the paise-invariant rule introduced in Part 1.6 and expanded in Part 21.)*

*Success response (`201 Created`) [ILLUSTRATIVE]:*
```json
{
  "id": "pay_x9y8z7",
  "order_id": "order_a1b2c3",
  "status": "initiated",
  "amount": 99900,
  "currency": "INR",
  "method": "upi",
  "created_at": "2026-01-15T10:30:00Z"
}
```

*Validation error (`422 Unprocessable Entity`) [ILLUSTRATIVE]:*
```json
{
  "error": {
    "code": "INVALID_AMOUNT",
    "description": "Amount must be a positive integer representing paise.",
    "field": "amount"
  }
}
```

*Idempotency behavior:* a repeat request with the same `Idempotency-Key` returns the original `201` response unchanged, rather than creating a second payment attempt.

*Retry behavior:* on a `5xx` response or a timeout, clients should retry with the **same** idempotency key, using exponential backoff.

*Security considerations:* the API key must be scoped to a specific merchant; raw card details (for the `card` method variant) should never appear in this request body directly in a well-designed system — instead, a client-side tokenization step (Part 12) exchanges card details for a token first.

## 18.3 Two More Endpoints, Fully Specified

**`POST /v1/payments/{id}/refund`**

*Purpose:* Refund all or part of a successful payment.

*Request headers:*
```text
Authorization: Bearer <api_key>
Idempotency-Key: <client-generated unique string>
Content-Type: application/json
```

*Request body [ILLUSTRATIVE]:*
```json
{
  "amount": 50000,
  "reason": "customer_return"
}
```
*(`amount` is optional — omitting it means "refund the full remaining refundable amount." When present, it must not exceed that remaining amount — see Part 7.6's refund-math rule.)*

*Success response (`201 Created`) [ILLUSTRATIVE]:*
```json
{
  "id": "rfnd_m4n5o6",
  "payment_id": "pay_x9y8z7",
  "amount": 50000,
  "status": "processing",
  "created_at": "2026-01-16T09:15:00Z"
}
```

*Validation error (`422 Unprocessable Entity`) [ILLUSTRATIVE]:*
```json
{
  "error": {
    "code": "REFUND_EXCEEDS_REMAINING_AMOUNT",
    "description": "Refund amount exceeds the remaining refundable balance on this payment.",
    "field": "amount"
  }
}
```

*Conflict error, attempting to refund a payment that isn't yet SUCCESS (`409 Conflict`) [ILLUSTRATIVE]:*
```json
{
  "error": {
    "code": "PAYMENT_NOT_REFUNDABLE",
    "description": "Only payments in SUCCESS or PARTIALLY_REFUNDED status can be refunded."
  }
}
```

*Idempotency, retry, and security notes:* identical pattern to `POST /v1/payments` above — same `Idempotency-Key` header contract, same "retry safely with the same key" behavior, same rule that the API key must be scoped to the merchant that owns the original payment (a merchant can never refund another merchant's payment, enforced server-side regardless of what the UI shows).

---

**`POST /v1/payments/{id}/capture`**

*Purpose:* Complete the second step of a card's authorize-then-capture flow (Part 4, Part 7.5), actually moving the funds that were held during authorization.

*Request headers:* same `Authorization` + `Idempotency-Key` pattern as above.

*Request body [ILLUSTRATIVE]:*
```json
{
  "amount": 99900
}
```
*(Supports capturing less than the authorized amount — a partial capture — but never more.)*

*Success response (`200 OK`) [ILLUSTRATIVE]:*
```json
{
  "id": "pay_x9y8z7",
  "status": "success",
  "captured_amount": 99900
}
```

*Conflict error, capturing an already-expired authorization (`409 Conflict`) [ILLUSTRATIVE]:*
```json
{
  "error": {
    "code": "AUTHORIZATION_EXPIRED",
    "description": "This payment's authorization window has expired and can no longer be captured. It has been auto-voided."
  }
}
```

*Business-logic note:* this is exactly the endpoint that makes Part 5's `AUTHORIZED → SUCCESS` transition happen — until this call succeeds, the customer's funds are *held*, not moved, which is why Part 25.4's test case ("authorization not captured within the allowed window → auto-voided") matters: a held authorization that's simply forgotten about is a real customer-facing problem, not a harmless no-op.

## 18.4 A Webhook Payload, Concretely

Part 7.7 describes webhook *behavior* (signing, retries, backoff). Here's the actual payload shape a merchant's endpoint receives for a `payment.success` event [ILLUSTRATIVE]:

```json
{
  "event": "payment.success",
  "event_id": "evt_p8q9r0",
  "created_at": "2026-01-15T10:30:02Z",
  "data": {
    "payment_id": "pay_x9y8z7",
    "order_id": "order_a1b2c3",
    "amount": 99900,
    "currency": "INR",
    "method": "upi",
    "status": "success"
  }
}
```

*Header the merchant uses to verify authenticity:*
```text
X-PAPG-Signature: <HMAC-SHA256 of the raw request body, using the merchant's webhook secret>
```

**Why `event_id` is a separate field from `payment_id`:** a merchant's own dedup logic (Part 9.6's "at-least-once delivery" principle) needs to key off `event_id`, not `payment_id` — the *same* payment can legitimately generate multiple different events over its lifetime (`payment.success`, then later `payment.refunded`), each with its own unique `event_id`, while sharing one `payment_id` throughout. Deduping by `payment_id` alone would incorrectly treat a genuine later event as a duplicate of an earlier one.

The remaining endpoints (`GET /payments/{id}`, `GET /settlements`, `GET /reconciliation`) follow the same documentation shape and map directly onto the modules described in Part 7.

---
