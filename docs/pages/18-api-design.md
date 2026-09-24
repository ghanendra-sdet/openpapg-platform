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

The remaining endpoints (`GET /payments/{id}`, `POST /payments/{id}/refund`, `POST /webhooks`, `GET /settlements`, `GET /reconciliation`) follow the same documentation shape — purpose, request, response, headers, auth, idempotency where relevant, validation and error responses, HTTP status codes, retry behavior, and security notes — and map directly onto the modules described in Part 7.

---
