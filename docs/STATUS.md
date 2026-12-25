# Status

Last updated 2026-12-24. What must be built is in `REQUIREMENTS.md`. The full status, including server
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
| Staff: the shelf of digital products; keeps asking the server while something is being made (R6.1) | `src/portal/DigitalProducts.jsx` |
| Staff: one product with its download, pages, sales page on a phone and a computer, versions, safety check, price, ad limit, and putting it on sale (R6.6, R6.8, R6.12, R9.1, R9.2) | `src/portal/ProductDetail.jsx`, `Versions.jsx`, `ProductPicture.jsx` |
| Staff: the ad as Facebook and Instagram show it, its picture and text to take along, its audience (R6.5, R6.13) | `src/portal/ProductAd.jsx` |
| Staff: the Google ads of a product and the words people search for (R6.5) | `src/portal/ProductSearchAds.jsx` |
| Staff: create a product's ads on Google or Meta paused, start and stop them, their cost, times shown, clicks and review (R6.2, R6.9) | `src/portal/ProductCampaigns.jsx` |
| Staff: market ideas with the button that makes a product; remove and bring back (R6.11) | `src/portal/MarketIdeas.jsx` |
| Staff: real figures on each market idea with a link to every source, and the button that collects them (R6.4) | `src/portal/Market.jsx` |
| Staff: what a product could earn after its ads, and its visits and sales by day (R6.15) | `src/portal/Earnings.jsx`, `src/portal/DailyBars.jsx` |
| Staff: the chat that does research, makes products and changes ideas, products, sales pages and ads (R6.3) | `src/portal/ProductChat.jsx` |
| Staff: every customer with their details; for each product or service the lead price, its one form, its ads and target area, what is missing before the ads can start, ad spend, review, leads (R5.9 to R5.12, R9.4) | `src/portal/StaffPortal.jsx`, `src/portal/OfferingAds.jsx`, `src/portal/LeadPrice.jsx` |
| Staff: send the ads to Google, start and pause them, link to each ad in Google Ads with its status (R5.17) | `src/portal/GoogleCampaign.jsx` |
| Staff: ad analytics inside each customer on the Customer leads tab: totals, by product or service, by ad and by day (R5.13) | `src/portal/Analytics.jsx`, `src/portal/DailyBars.jsx` |

## Not built

- Meta Ads is built but not switched on. Until then the page offers the ad's picture to download and its text to copy, and hides the campaign form.
- How many people Meta's ads could reach for a market idea. It is shown for each ad put on Meta.
- Audio and video products.

## Decisions

- The **Digital products tab is hidden** since 2026-12-25, at the owner's wish. Nothing was deleted; to show it again, set `digitalProducts` to `true` in `src/features.js`.
- Work on a digital product goes on when the page is closed. The page asks again every few seconds only while something is being made or answered.
- The chat and the buttons do the same things through the same server functions. Putting a product on sale and starting an ad are buttons only.
- The chat knows which product, part or idea is open; "About:" above the message box shows it and can be cleared.
- Pictures of products need the login, so they are fetched and shown as local addresses. A version never changes, so each is fetched once.
- The preview of a sales page runs in a sandboxed frame.
- Every figure on a market idea comes from the server with the page it stands on, and is shown with that link. The scores are the AI's judgment, and the page says so. The portal works out nothing itself.
- Numbers in brackets in a chat answer are links to the pages it names, listed below it. An address that is not a web address is shown as plain text.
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
