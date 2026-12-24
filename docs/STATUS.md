# Status

Last updated 2026-12-23. What must be built is in `REQUIREMENTS.md`. The full status, including server
setup, go-live steps, open risks and the handover notes for a new session, is in the private `AI_MARKETING` repo. **This repo is public**: keep
prices, formulas, AWS details, security gaps and customer names out of it.

Everything under "Built and tested" is live. If a change also needs a newer server, the server is pushed first.

## Built and tested

| Screen | File |
|---|---|
| Sign-up with limitations and an on-page Stripe card pop-in; login; verify email; reset password | `src/App.jsx`, `src/CardEntry.jsx`, `src/BusinessFields.jsx` |
| Address and city list on sign-up and on each product or service; only a chosen place is accepted | `src/PlaceField.jsx` |
| Loads the account, finishes sign-up, picks the customer or staff portal | `src/portal/Portal.jsx` |
| Customer: products and services, the first one from sign-up; add and change them (R3.7, R4.7) | `src/portal/Offerings.jsx` |
| Customer: leads and charges, accept a price for each product or service, business details, emails and password, card, stop or close | `src/portal/CustomerPortal.jsx` |
| One lead with its cost, the same for customers and staff; the email about a lead leaves the cost out (R5.14) | `src/portal/LeadRecord.jsx` |
| Whether a product or service is active, waiting for a price, waiting for an answer, or declined (R9.5) | `src/portal/ProductStatus.jsx` |
| Staff: digital products with sale price, ad spend limit and ad drafts | `src/portal/ProductWorkspace.jsx` |
| Staff: every customer with their details; for each product or service the lead price, its one form, its ads and target area, what is missing before the ads can start, ad spend, review, leads (R5.9 to R5.12, R9.4) | `src/portal/StaffPortal.jsx`, `src/portal/OfferingAds.jsx`, `src/portal/LeadPrice.jsx` |
| Staff: ad analytics inside each customer on the Customer leads tab: totals, by product or service, by ad and by day (R5.13) | `src/portal/Analytics.jsx`, `src/portal/DailyBars.jsx` |

## Not built

- Product chatbot, real market research, compliance check, product files, purchase page. Products, scores and the Market ideas figures are sample data, and the page says so.
- Live Google Ads and Meta Ads data. Staff type the spend, times shown and clicks from Google Ads by hand for now, and nothing in the portal starts a Google ad yet. Launching or stopping a campaign only changes our own record.

## Decisions

- Card numbers go straight to Stripe. This app only ever holds Stripe's reference, the brand and the last four digits.
- The details and card given at sign-up wait in the browser for up to a day, in any tab, until the first login, and are only ever sent to the account with the same email.
- What customers call "products and services" is called an "offering" in the code, to keep it apart from Atom 5's own digital products.
- A product or service is "active" once its customer has accepted a price, by replying yes to our email or in the portal. The server decides this; the portal only shows it.
- The product or service link a customer gives is information for the AI. The ads link to our form, not to that page.
- The server decides who is staff. The check in `src/onboarding.js` only hides the card box for company emails.
- Dialogs render on `document.body`, because the grayscale filter on the page breaks fixed positioning.

## Stripe key

The publishable key is in `.github/workflows/deploy-pages.yml`. It is public by design. An Actions variable
named `STRIPE_PUBLISHABLE_KEY` replaces it, for example with a `pk_test_` key.
