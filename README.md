# Digital Product Miner UI

React/Vite customer signup and paid dashboard for the Digital Product Miner API.

## Setup

Copy `.env.example` to `.env`, set the values below, run `npm install`, then run `npm run dev`. Vite variables are public and are embedded at build time; rebuild and redeploy after changing them.

- `VITE_API_BASE_URL`: HTTPS backend origin, without a trailing slash. The backend must allow the frontend origin via CORS, including `Authorization`, `Content-Type`, GET, POST and PUT.
- `VITE_COGNITO_REGION`: region of the user pool (defaults to `us-east-2`).
- `VITE_COGNITO_USER_POOL_CLIENT_ID`: public user-pool app client ID with **no client secret**. Enable self-service signup, email verification, password recovery, and `USER_PASSWORD_AUTH` on the pool/client. The frontend requires at least 12 characters with uppercase, lowercase, a number, and a symbol; align the pool password policy accordingly. Configure Cognito email delivery and the correct verification attributes.

Configure the backend separately with the matching Cognito pool/client, customer storage, Stripe secret and price, and billing return URLs. No Stripe keys or card fields belong in the frontend. The backend creates hosted Checkout and customer billing portal sessions. Set its success, cancellation, and portal return URLs to the deployed UI's `#portal` route (for example `https://example.com/app/#portal`); add any desired query parameters **before** the hash. These URLs must meet the backend's HTTPS requirements. Checkout cancellation or return does not imply payment: the UI re-queries billing status on return and offers refresh/retry.

## Customer flow

Customers enter their business details and password, confirm the email code, and sign in. An unconfirmed user who signs in is directed to email verification, where they can resend a code. Password recovery remains available from login. Passwords are sent only to Cognito, kept in component memory while needed, and never written to browser storage or sent to the application backend. An account requiring a new password is also supported. If signup is disabled, an app client is incorrect, email delivery fails, or the password violates the pool policy, Cognito reports an error on the relevant screen.

Business details are retained in tab-scoped session storage, when available, without passwords. After login they are sent to `PUT /api/v1/customer/profile` only for the matching account; failures remain visible and can be retried. Checkout and billing portal redirects are disabled until pending details are saved or explicitly discarded, to avoid losing an unsaved draft. If session storage is unavailable, the draft exists only in memory: do not refresh, close the tab, or navigate externally before saving it. The ID token is held in session storage when available and otherwise only in memory; an expired or unavailable session requires login again.

The portal calls `GET /api/v1/billing/status` and displays the dashboard only when the response contains `active: true`. Inactive users can open hosted Checkout via `POST /api/v1/billing/checkout`; users with `has_customer: true` can open the billing portal via `POST /api/v1/billing/portal`. Both endpoints must return an HTTPS `url`. Status is checked again after browser return/visibility changes and can be refreshed manually. Billing errors fail closed and remain visible; a `409` may mean an existing subscription must be managed in the billing portal. Server-side authorization must independently enforce entitlements; the UI is not a security boundary.

If the Cognito client ID is missing, customer signup and login are unavailable and the UI explicitly reports the configuration error. The old shared-password backend login is not used and cannot grant paid portal access.

## Build and test

- `npm test`
- `npm run build`
- `npm run preview`

The automated tests use mocked Cognito and billing services; a deployed Cognito pool, Stripe test-mode configuration, email delivery, CORS, and return URLs still require an end-to-end integration check.
