# RAHGO Payment System — Implementation and Release Gate

## Current repository findings (2026-12-23)

The SQLAlchemy model layer already defines these payment-related tables:
- `subscription_plans`
- `subscriptions`
- `payments`
- `invoices`
- `refunds`
- `payment_webhooks`

They are included in `Base.metadata`, so the reviewed application-table migration will apply row-level security and revoke direct Data API access when the backend database migration is actually run. The existing models are a starting schema, not proof that payment processing is operational.

The website already has a pricing route, a student billing route, organization billing route, admin navigation entries for Payments and Subscription Plans, and a manual payment-method information page. These route labels and screens must not be described as a working checkout or finance system.

## Required implementation work

### 1. Pricing and catalogue
- Read plans from the backend, not hard-coded frontend price cards.
- Keep Free available to everyone.
- Store audience, currency, billing interval, feature entitlements, active state, and effective dates.
- Treat the suggested PKR prices as draft proposals until the owner confirms them.
- Never advertise a plan as purchasable while its checkout provider is disabled.

### 2. Checkout and payment lifecycle
- Create an internal order/payment intent server-side, tied to the authenticated user or a verified organization membership.
- Use an approved provider-hosted checkout only after merchant eligibility, fees, settlement, recurring billing, webhook signature verification, and cancellation behavior are confirmed.
- Verify payment server-side using an authenticated provider webhook/API. Browser success redirects are never proof of payment.
- Enforce idempotency for checkout requests and provider event IDs; reject amount/currency/owner mismatches.
- Do not store card numbers, CVVs, wallet credentials, or provider secrets.
- Manual bank/wallet transfers must remain `pending` until a finance-authorized administrator reconciles the exact amount, currency, recipient and transaction reference. A screenshot or browser message is not payment verification.

### 3. Student and organization billing
- Provide current plan, status, renewal period, cancellation, payment history, invoice download, refund requests, and payment-method references.
- Organization billing must verify membership and organization ownership/finance permission on every request.
- Never expose another account's invoices, payments, subscriptions, or refund requests.

### 4. Finance administration
- Restrict finance actions to dedicated server-side permissions, not merely an admin login.
- Provide filters, pagination, provider references, failed/pending/successful states, refunds, invoices, reconciliation and CSV export.
- Log every financial state transition with actor, timestamp, reason, before/after state and request identifier.
- Never let a paid plan bypass listing verification, content review, or publication approval.

### 5. Refunds, invoices and recurring billing
- A refund request is not a completed refund. Update payment state only after provider confirmation or documented manual reconciliation.
- Issue invoices only for verified successful payments. Preserve immutable invoice numbers and transaction history.
- Do not enable auto-renewal, trials, proration, coupons or grace periods until the selected provider supports and tests those flows.

## Current hard blockers

- No payment gateway has been selected or connected. JazzCash, Easypaisa, PayFast and Stripe remain candidates, not integrations.
- No provider merchant credentials or webhook signing secrets are configured.
- RAHGO is being developed under a strict $0 infrastructure rule. Do not create a paid merchant/service commitment, enable a paid gateway, or request card details without explicit approval.
- The Supabase project currently contains the public catalog tables/views only; the application schema and its payment tables are not installed there.
- The FastAPI backend has no configured server-side `DATABASE_URL`. Therefore backend payment routes cannot yet be exercised against the actual database.
- No automatic payment verification, subscription activation, refund execution, or finance reconciliation is currently proven.

## Release acceptance checklist

- [ ] Database migration applied and schema verification passes.
- [ ] RLS and grants audited for every payment table; client roles have no direct write access.
- [ ] Plan catalogue is server-managed and draft prices are clearly identified.
- [ ] Authenticated student and organization ownership tests pass.
- [ ] Provider merchant account and server-only credentials are configured, if a gateway is approved.
- [ ] Signed webhook verification, idempotency, replay protection and amount/currency checks pass.
- [ ] Subscription activation only follows verified settlement.
- [ ] Refund state only changes after confirmed provider refund.
- [ ] Invoice generation and download access tests pass.
- [ ] Finance RBAC, audit trail, duplicate payment, failure and dispute tests pass.
- [ ] End-to-end sandbox tests pass without charging a real customer.
- [ ] Owner explicitly approves production payment activation.

## Safety decision

Until the above blockers are cleared, RAHGO must keep checkout disabled and show pricing as informational/planned. Existing manual payment instructions are not an automatic gateway. No deployment, merge, public release, paid service activation, or live transaction is authorized by this implementation document.
