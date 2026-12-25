# Product requirements

Set by the owner (Atom 5 Engineering) on 2026-12-22. This is the source of truth for what the
system must do. The private `AI_MARKETING` repo has the full copy; change both together. **This repo
is public**, so never add prices, formulas, AWS details, security gaps or customer names here.
What is built so far is in `STATUS.md`.

Rules marked **STRICT** may not be relaxed without the owner saying so.

## 1. Two sides, chosen by the verified login email

| | Lead generation | Digital products |
|---|---|---|
| Who logs in | Customers: any email **not** at `atom5engineering.com` | Atom 5 employees: `@atom5engineering.com` |
| Purpose | Customers advertise what they sell; we sell them leads | Atom 5 makes and sells its own digital products |
| Ad system | **Google Ads only**, with forms | **Google Ads or Meta Ads** (Facebook and Instagram), chosen by staff for each campaign. Changed by the owner on 2026-12-24; it was Meta only |
| Money | Customer's card is charged **per lead** | Buyers pay by Stripe for a download |

Each side has its own ad system. Do not mix them.

## 2. Customer data isolation — STRICT

- R2.1 Every customer gets a folder in the `ai.marketing` bucket: `customers/<id>/`. Their sign-up JSON appears there.
- R2.2 The folder has designated subfolders, including one holding **every automated email reply** we sent them.
- R2.3 Anything that retrieves customer data, including the AI that writes replies, uses **only that customer's folder** and never another customer's.
- R2.4 Only the email the customer signed up with can talk to us. Extra addresses must be added to that customer's account first (see R4.2).
- R2.5 **Every email our system sends**, including replies inside a chain, ends with the Atom 5 logo and `www.atom5engineering.com` under it, and nothing else: no company name and no email address. The sender's name is just **Atom 5**.

## 3. Sign-up

- R3.1 Sign-up is the first thing a new visitor sees.
- R3.2 The card is entered **on the sign-up page**, with the Stripe logo, ideally as a Stripe pop-in. **Never a link that leaves the page.**
- R3.3 Sign-up includes a section for the business's **limitations** (what it cannot or will not do), so AI-made forms can ask about them.
- R3.4 The business location is chosen from a list of real addresses and cities (US). Typed text that was not confirmed is never accepted.
- R3.5 Staff (verified @atom5engineering.com logins) see **every customer's sign-up details** on the Customer leads page. Everyone else sees **only their own**, on their own account.
- R3.6 After sign-up, the business gets a **welcome email** by name, from `info@atom5engineering.com`, which it can reply to with questions at any time.
- R3.7 The sign-up form **is the customer's first product or service**. There is no separate step for it.
- R3.8 **Staff get an email** when someone signs up, and when a customer adds a product or service. It asks them to set the lead price in the portal. It goes to everyone with an @atom5engineering.com login.

## 4. Customer account (after login)

- R4.1 Sign-up information can be changed after login.
- R4.2 Customers can change their email and add more than one email.
- R4.3 Password reset, handled in AWS (Cognito).
- R4.4 Customers can **discontinue** the service.
- R4.5 Customers can **close the account**, which deletes their S3 folder, their card, and everything else.
- R4.6 Customers see how much they have been charged: the total, and for which leads. This comes from S3.
- R4.7 Customers can add **more products or services** in their portal, with the same questions as at sign-up, and change them later.
- R4.8 Stopping the service and closing the account both **ask "are you sure?" first**, so nobody does either by accident. Closing also needs the word DELETE typed in. (Added 2026-12-23.)

## 5. Lead generation (Google Ads)

- R5.1 The Google ad **links straight to our form**, never to the customer's own website. On the form people describe what they are looking for and leave their name, email and other contact details.
- R5.2 The form is made **automatically, by an AI agent**, from what the customer filled in about that product or service, including their limitations and **their location**. The page's HTML is agent-made too.
- R5.3 The form does **not** describe or market the business. It is a simple, neat, elegant form asking what the person is looking for.
- R5.4 Each response comes back to our system, and an AI agent decides whether it matches that customer's sign-up information. The agent defines the match criteria.
- R5.5 A match is a **lead**. On each lead: charge the customer's card, and email them the lead's details (without the cost: see R5.14).
- R5.6 Something reads the Google campaigns **periodically**, tracks responses, and records it all in S3. A change made directly in Google Ads must show up in our system.
- R5.7 Forms, pages, criteria, responses, matches, leads and charges are all recorded in S3 in **one standard format**.
- R5.8 Prompts will be tuned later, so keep them easy to change.
- R5.9 Staff see **how much we have spent on ads for each form**. Customers do not see it.
- R5.10 **One form per product or service, and a few ads per product or service** that all link to that one form.
- R5.11 **The ads are shown where the customer said they work**: the address or city and the distance they entered for that product or service.
- R5.12 **STRICT: no ad may start until staff have set the lead price** in the portal. The customer must also have accepted it, so a lead is never charged at a price they did not agree to.
- R5.13 The portal has **ad analytics for staff**: spend and engagement **for each customer, by product or service** and by ad, on the **Customer leads tab**. There is no separate analytics tab. (Changed 2026-12-23.) The same is visible in **Google Analytics**, under the login info@atom5engineering.com.
- R5.14 The email about a new lead **does not say what the lead cost**. The lead and its cost are listed in the customer's portal, and in the portal of the @atom5engineering.com logins. (Added 2026-12-23.)
- R5.15 The forms, and so the ads, use a web address of their own that **does not contain "atom5engineering"**. The pages that sell our own digital products are there too (R6.8). (Added 2026-12-23, changed 2026-12-24.)
- R5.16 The forms name us **once, in small letters at the bottom**, with the privacy policy. The consent line links to the privacy policy. (Added 2026-12-23.)
- R5.17 Once an ad is on Google, the staff portal shows a **clickable link to that ad in Google Ads**, next to the form link, with its status (paused, in review, running, rejected). (Added 2026-12-24.)

## 6. Digital products (Atom 5 only)

- R6.1 A digital products page, with its own folder in `ai.marketing`, holding the market ideas and the products that have been made.
- R6.2 It records where each product was advertised and how much was spent on it.
- R6.3 A chatbot on that page does the market research and creates a digital product of the user's choosing, just as the market idea defines it or with extra wishes. It can also **change** what exists when asked: the market ideas, the product itself, its sales page and its ad. Products can be added, removed and tuned from the chat. (Extended 2026-12-24.)
- R6.4 The AI does market research with **real figures, each with its source and date**, to judge how marketable a product is. A figure is never invented, and a guess is called a guess. (Changed 2026-12-24: the owner had seen made-up sales figures and asked for accurate ones. The first plan, data from Meta Ads and Google Ads, is only partly possible: see `STATUS.md`.)
- R6.5 The page says how and where to market the product. The user decides how and where to sell it.
- R6.6 A **safety and compliance check must pass before** a product is created and deployed.
- R6.7 Products are downloadable for now: mp4, mp3 or similar.
- R6.8 The ad sends buyers to a **landing page at the same web address as the forms**, with Stripe payment and then the download. (Changed 2026-12-24.)
- R6.9 A campaign selling a product can be stopped.
- R6.10 A page for Atom 5 employees to review the leads generated for customers.
- R6.11 A **button on each market idea** turns it into a product. (Added 2026-12-24.)
- R6.12 Staff can **preview** a product, also by downloading it, and preview its ad and its sales page. (Added 2026-12-24.)
- R6.13 Every ad gets a **convincing and beautiful picture**, so that it stands out. (Added 2026-12-24.)
- R6.14 Ideas, products, sales pages and ads are all saved **neatly in S3**. (Added 2026-12-24.)
- R6.15 Staff see **what a product could realistically earn** after its ads, and how many visits and sales its own page has had. (Added 2026-12-24.)

## 7. Look and feel

- R7.1 The portal follows the Atom 5 style of `a5_website_ui`; `remas_ui` is a second reference. Black, white and gray, thin Roboto.
- R7.2 The portal background is a **single fade to black**, not several stacked fades.
- R7.3 The products, the Google forms and the Meta ads do **not** use the Atom 5 style. They look like whatever suits the customer or product.
- R7.4 The portal menu is **down the left side** of the screen, for customers and staff. On phones it sits on top, lined up on the left.

## 8. Working rules

- R8.1 Keep these documents current, so the context survives between sessions.
- R8.2 Secrets (Stripe, Meta, Google, passwords) live in AWS Secrets Manager only. Never in Git, chat, logs or the frontend.
- R8.3 Pushing to `main` deploys both repos. Push, change AWS, or spend ad money only when the owner says so.

## 9. Pricing (added by the owner on 2026-12-22)

- R9.1 On the digital products page, staff set a limit on ad spend for each product.
- R9.2 On the same page, staff set the price the product sells for.
- R9.3 The leads side has a lead price calculator. How it works is documented in the private repo. Since 2026-12-23 it is only a helper: see R9.4.
- R9.4 Staff type the lead price in themselves, separately for each customer's product or service. Only @atom5engineering.com logins can see and use this; the customer sees the price they are offered. (Added 2026-12-23.)
- R9.5 **When staff set a price, the customer gets an email and can simply reply yes or no.** An AI classifier reads the reply. A yes makes that product or service **active**, so we can start selling them leads for it. Accepting in the portal works too. (Added 2026-12-23.)
