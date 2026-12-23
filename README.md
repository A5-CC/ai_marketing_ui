# AI Marketing (UI)

React and Vite frontend for the Atom 5 marketing platform: sign-up, the customer portal and the Atom 5 staff portal.

Start with [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) and [docs/STATUS.md](docs/STATUS.md).

## Run locally

```
cp .env.example .env
npm install
npm run dev
npm test
npm run build
```

## Settings

These are public and built into the site, so rebuild after changing them. Never put a secret here.

| Variable | Meaning |
|---|---|
| `VITE_API_BASE_URL` | Backend address, without a trailing slash. The backend must list this site in `ALLOWED_ORIGINS` |
| `VITE_COGNITO_REGION`, `VITE_COGNITO_USER_POOL_CLIENT_ID` | The Cognito user pool app client. It must be a public client with no secret |
| `VITE_STRIPE_PUBLISHABLE_KEY` | Stripe's publishable key (`pk_...`). Without it, the card box says a card can be added later |

Pushing to `main` deploys to GitHub Pages. The Stripe publishable key is set in the deploy workflow; an Actions variable named `STRIPE_PUBLISHABLE_KEY` replaces it.
