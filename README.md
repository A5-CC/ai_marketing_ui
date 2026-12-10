# Digital Product Miner UI

UI dashboard for the Digital Product Miner backend.

## Features

- Left panel graph of most promising product ideas
- Click any idea node/list item to load lower panel metrics
- Lower panel shows platform-level metrics:
  - platform name
  - listing volume
  - sales frequency per week
  - average price
  - estimated monthly revenue
- RAG/research search section wired to `/api/v1/search`

## Setup

1. Copy env file
   - `cp .env.example .env`
2. Install dependencies
   - `npm install`
3. Start UI
   - `npm run dev`

Default URL: `http://localhost:5173`

## API base URL

Set in `.env`:

- `VITE_API_BASE_URL=http://<backend-host>:8000`

For your EC2 backend, current value is:

- `http://3.135.194.92:8000`

## Cognito portal login

For individual email accounts and password recovery, set these Vite build variables:

- `VITE_COGNITO_REGION` — AWS region containing the Cognito user pool.
- `VITE_COGNITO_USER_POOL_CLIENT_ID` — public app client ID (no client secret); the current pool is `us-east-2_cFesF8fq9` and client is `3fcde74gng2iihd8nftqovb2e8`.
- `VITE_API_BASE_URL` — the FastAPI API base URL.

The API must also be configured with the matching `COGNITO_REGION`, `COGNITO_USER_POOL_ID`, and `COGNITO_APP_CLIENT_ID`. Create users in the Cognito console; do not put passwords or AWS credentials in frontend configuration. With the Cognito client ID omitted, the UI retains the legacy shared-password login and does not show password recovery.

## Build

- `npm run build`
- `npm run preview`
