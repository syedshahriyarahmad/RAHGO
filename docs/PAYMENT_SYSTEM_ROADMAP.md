# RAHGO payment system — product and implementation specification

Status: **Planning only — no live checkout or recurring billing.**
Owner budget rule: keep RAHGO at $0 where possible. Do not activate a paid gateway, paid API, paid hosting tier, paid AI service or billing-required service without the owner's separate approval. The proposed prices below are planning examples, not approved commercial prices.

## 1. Free-first product rules

The following remain free:
- Public opportunity search, detail pages and official application links.
- Ordinary student registration and basic account access.
- Basic profile, saved opportunities and basic application tracking, subject to the free infrastructure limits disclosed by RAHGO.

Optional paid services may be considered later, only after the owner approves the business model, prices, provider, legal terms and operating costs. Do not make payment a condition for viewing scholarship details or following an official application link. Payment must never influence verification, eligibility, approval or organic search ranking.

## 2. Proposed products and indicative prices

All amounts are in PKR and are unapproved planning values. Before display as a live offer, validate demand, tax treatment, delivery capacity, provider fees, cancellation terms and refund policy.

### Student memberships
| Plan | Indicative price | Proposed features |
|---|---:|---|
| Free | Rs. 0 | Public discovery, official links, account, saves, basic tracker and basic profile |
| RAHGO Plus | Rs. 499/month | Advanced filters, personalized matching, deadline reminders, readiness checklist, university comparison and document organization |
| RAHGO Pro | Rs. 999/month | Plus features, advanced planning, multiple CV versions, enhanced career profile, progress analytics and priority support |

Quarterly/yearly plans and free trials are deferred. No auto-renewal until the selected provider demonstrably supports it and renewal/cancellation/refund tests pass.

### Individual career services
| Service | Indicative price |
|---|---:|
| CV review | Rs. 500 |
| Professional CV formatting | Rs. 1,000 |
| Motivation letter review | Rs. 700 |
| Application document review | Rs. 1,000 |
| Interview preparation session | Rs. 1,500 |
| Complete application guidance | Rs. 2,500 |

Every service needs a written scope, delivery time, revision limit, customer-provided inputs, cancellation/refund conditions and support route. Never promise admission, scholarship, employment, visa or selection.

### Organization plans
| Plan | Indicative price | Proposed scope |
|---|---:|---|
| Basic | Free | Organization profile and limited opportunity submissions |
| Standard | Rs. 4,999/month | Higher listing limits, additional team members and basic analytics |
| Professional | Rs. 9,999/month | Advanced analytics and listing management |
| Enterprise | Custom | Agreed team access, integrations and support |

Paid placement must be visibly labelled Featured or Sponsored. Payment cannot bypass organization verification, source permission, evidence review or administrator publication approval.

### Featured promotion
Potential packages: 7-day, 15-day and 30-day listing promotion, homepage banner and featured organization profile. These are not currently purchasable. Admin review and publication gates remain mandatory.

## 3. Payment provider selection

Potential providers to assess: JazzCash, Easypaisa, PayFast and Stripe. Their mention is not evidence that RAHGO is eligible or integrated.

Before selecting one, document:
- Business/entity and merchant onboarding eligibility for the owner.
- Supported customer countries, currencies and settlement account.
- One-time and recurring payment support (separately).
- Hosted checkout/tokenization and webhook signature verification.
- Refund, partial refund, dispute and chargeback APIs.
- Provider fees, settlement time, reserves, minimums and tax documents.
- Sandbox availability, support and production approval.
- Whether account creation or use requires payment information or a paid plan.

Choose one provider only after the owner confirms eligibility and cost. Never integrate multiple gateways simultaneously just for appearance. Stripe availability must be checked against the actual registered business country and legal entity, not assumed from customer location.

The existing JazzCash/Easypaisa/UBL details on the manual payment information page are not a payment gateway. They do not prove a transfer, create an order, verify a payment, or activate an entitlement. Keep the warning on that page. Manual reconciliation, if ever enabled, must require a submitted reference, independent bank/wallet statement verification and an audited finance-admin action.

## 4. Student payment journey

1. Pricing page explains free and optional products, billing period, currency, renewal and cancellation.
2. Authenticated student selects a plan/service and sees a final order summary.
3. Backend creates a pending order and a provider checkout session using a server-side secret.
4. Student completes checkout on the provider-hosted page.
5. Provider sends a signed webhook to the backend.
6. Backend validates signature, provider account, event type, amount, currency, internal order reference and transaction state.
7. Idempotent transaction processing records the verified payment.
8. Entitlement is activated only after server-side verification and successful database commit.
9. Student receives a receipt/confirmation and can view billing history.
10. Cancellation, failed renewal, refund and dispute events update the entitlement through audited backend workflows.

A browser redirect or client-side success message must never activate a plan. A webhook must be signature-verified and idempotent; duplicate or out-of-order events must not double-charge, double-refund or extend a subscription twice.

## 5. Student billing area

Add a protected Billing & Subscription area to the student dashboard:
- Current plan and entitlement state.
- Billing period and next renewal only when provider data confirms it.
- Payment method brand/provider reference only; never card number/CVV.
- Change plan, cancel renewal and upgrade/downgrade where supported.
- Payment history and downloadable invoices/receipts.
- Refund request and status.
- Payment-method management through provider-hosted/tokenized flows.
- Clear empty state for Free plan and no transactions.

Never display sample values as a real active plan, next renewal date, wallet/card or payment history. No fake “Active” badge or invented receipt.

## 6. Organization billing area

Organization dashboard may expose plan, listing quota, team quota, sponsored placement orders, invoices and billing history after the same verified payment lifecycle exists. Organization identity and every listing still require normal review. Payment does not grant a verified badge or automatic publication.

## 7. Super Admin — Payments & Finance

Restrict to explicit finance permissions and MFA. Support:
- Payment search by internal/provider transaction ID, user/org and status.
- Pending, processing, successful, failed, cancelled, refunded, partially refunded and disputed states.
- Plans, prices, feature entitlements, taxes/currencies and provider configuration.
- Subscription lifecycle, renewals, grace period, cancellation and proration policy.
- Refund request/review/execute/confirm workflow.
- Invoices/receipts and exportable reconciliation.
- Provider fee and settlement reporting when supplied by the provider.
- Webhook event inbox, signature result, retries, duplicate detection and dead-letter queue.
- Suspicious activity review and chargeback tracking.
- Manual adjustments only with reason, permission, independent evidence and immutable audit entry.
- Financial audit log and least-privilege access.

Do not expose card data or provider secrets to finance dashboard clients. Separate viewing, refunding, plan editing and provider configuration permissions. Require dual approval for high-value refunds or sensitive finance configuration where feasible.

## 8. Data model

The requested logical entities are:
- `plans`: plan identity, audience, currency, price, interval, status and version.
- `plan_features`: feature/limit definitions and entitlement values.
- `subscriptions`: owner, plan version, provider reference, status, period start/end, cancel-at-period-end and timestamps.
- `payments`: order, payer, provider, provider transaction ID, amount, currency, status, fee/tax if supplied, idempotency key and timestamps.
- `payment_methods`: provider token/reference and safe display metadata only.
- `invoices`: invoice number, line items, totals, tax fields, currency and issue status.
- `refunds`: payment, amount, reason, requester, reviewer, provider refund ID and status.
- `orders` and `order_items`: one-time service/featured placement purchase and immutable price snapshot.
- `coupons` and `coupon_redemptions`: restrictions, validity, limits and redemption audit.
- `payment_webhook_events`: provider event ID, signature verification outcome, received/processed timestamps, retry state and safe payload metadata.
- `tax_records`: jurisdiction, rate, basis, amount and tax invoice reference.
- `financial_audit_logs`: actor, permission, action, before/after reference, reason and timestamp.

Use UUID primary keys, foreign keys, unique provider-event IDs, unique provider transaction references within provider scope, decimal/numeric amounts (never floating point), ISO currency codes, UTC timestamps, explicit status enums/check constraints, indexes and transaction boundaries. Preserve immutable order price/tax snapshots. Do not store PAN, CVV, raw card details, wallet PINs, passwords or provider secrets. Avoid storing unnecessary payment-method personal data.

Before adding migrations, inspect existing SQLAlchemy payment models and Alembic revisions. Extend existing tables safely; do not create duplicate payment schemas. Existing model definitions or route stubs do not establish that the database migration has been applied.

## 9. Payment statuses and lifecycle rules

Payment states: pending, processing, successful, failed, cancelled, refunded, partially_refunded and disputed. Define allowed transitions and reject impossible transitions. Refund status is separate from payment status. A refund request is not a completed refund. A provider refund confirmation is required before marking it complete.

Subscription states should include pending, trialing (only if later offered), active, past_due, paused, cancelled, expired and incomplete. Entitlement access must be derived server-side from a valid subscription/order, not a client-supplied plan name.

## 10. Security, privacy and accounting controls

- Hosted checkout/tokenization; no card-data handling by RAHGO.
- Provider secrets only in encrypted server-side environment variables.
- Verify webhook signatures against raw request bytes and provider documentation.
- Idempotency for checkout creation, webhook processing, refunds and entitlement changes.
- Amount/currency/order reconciliation against the provider API where supported.
- CSRF/origin protection for browser actions, authentication and rate limits.
- Least privilege, MFA, append-only finance audit history and reason codes.
- Never log secrets, full payment credentials or unnecessary personal data.
- Invoice numbering, tax and consumer-law rules reviewed for the actual operating jurisdiction.
- Refund/dispute processes tested with provider sandbox events before production.
- Backups and reconciliation exports protected as financial records.
- No checkout or entitlement activation if provider verification is unavailable.

## 11. Delivery sequence and acceptance gates

| Stage | Work | Exit condition |
|---|---|---|
| 1 | Confirm free/paid feature boundary, approved prices and terms | Owner approves business model and prices |
| 2 | Audit existing models, routes, migrations and admin permissions | No duplicate schema; gap report approved |
| 3 | Plans/pricing page and feature entitlement catalogue | Clear draft pricing; no misleading live checkout |
| 4 | Choose one eligible provider | Written eligibility, fees, currency and recurring support confirmed |
| 5 | Backend orders and hosted checkout | Server creates pending order; secrets stay server-side |
| 6 | Signed webhook and idempotency | Forged, duplicate, delayed and out-of-order events rejected/handled |
| 7 | Entitlement/subscription lifecycle | No client-side activation; renewal/cancellation/failure tested |
| 8 | Student and organization billing | Ownership/role checks and empty states tested |
| 9 | Finance admin, refunds and audit | Least privilege, reason codes and provider-confirmed refunds |
| 10 | Invoice, tax, exports and reconciliation | Amounts reconcile with provider statements |
| 11 | Security and sandbox acceptance | End-to-end tests pass with no real charges |
| 12 | Production enablement | Explicit owner approval, provider approval and operational support ready |

## 12. Current RAHGO status

As of the last repository/service audit:
- The website has a manual payment information page. It is not a gateway or checkout.
- Payment checkout and recurring billing are disabled/unconfigured.
- Payment-related model source exists in the backend model collection, but exact schema completeness and live database migration status must be verified before reuse.
- Backend `DATABASE_URL` and GitHub Actions database secret were not configured at last audit, so the backend payment schema cannot be called operational.
- No provider has been selected or merchant eligibility verified.
- No signed payment webhook, real checkout, subscription activation or refund integration is confirmed operational.
- The suggested prices are not approved live prices.
- No payment should be requested or accepted through RAHGO until a safe provider or independently verified manual process is formally enabled.

## 13. Owner decisions required before launch

1. Confirm whether optional paid services are allowed at all, given the $0/free-first product direction.
2. Approve or replace each proposed price and feature boundary.
3. Confirm legal merchant/business identity and country of registration.
4. Approve one provider after its eligibility, fees and settlement terms are checked.
5. Approve service delivery, cancellation, refund, privacy and tax terms.
6. Explicitly authorize production checkout after sandbox and reconciliation tests pass.

Until then, the pricing page is informational and checkout controls remain unavailable.
