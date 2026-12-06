# BAHATI FASHION HOUSE

A responsive fashion storefront for the family-owned business based in Kitale, Kenya. The application uses React, Vite, Express, and SQLite compiled to WebAssembly.

The supplied contact details are configured as defaults:

- WhatsApp and phone: `+254110513073`
- Email: `imbalajoy@gmail.com`
- Instagram: [@j0ey_ab.by](https://www.instagram.com/j0ey_ab.by/)
- Location: Kitale, Kenya (city-level only; no shop address or exact coordinates are claimed)
- Slogan: **WHERE ELEGANCE MEETS CONFIDENCE.**

## Run locally

1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env`. Set a long random `JWT_SECRET`, a unique `ADMIN_EMAIL`, and strong `ADMIN_PASSWORD`.
3. Install packages and run the frontend and API:

   ```powershell
   npm.cmd install
   npm.cmd run dev
   ```

4. Visit `http://localhost:5173`. Vite proxies `/api` and `/uploads` to the Express API on port `3001`.
5. The customer account route is `/account`; the protected owner dashboard is `/admin`.

The database defaults to `data/bahati.sqlite`; set `DATABASE_PATH` to an absolute, persistent path if needed. Uploaded photographs are stored in `uploads/`. Back up both locations. The project uses WebAssembly SQLite and does not require native C++ build tools.

## Implemented

- Home, searchable shop, category/size/colour/price filters, product details, cart, checkout, About, gallery preview, reviews, contact/map, customer account, FAQs, delivery/returns, privacy, terms, and admin routes.
- Categories include men's, women's, and children's fashion, dresses, shirts/tops, trousers/jeans, shoes, accessories, and collections.
- A balanced catalogue of 207 demonstration products (23 per category) is seeded without claiming verified inventory; sample prices, images, descriptions, colours, and sizes must be replaced or confirmed by the owner.
- Product colour choices show an explicitly illustrative colour preview unless the owner uploads an exact variant photo in the protected admin product form. Selecting a colour and uploading its image saves the mapping; the API validates that mapped names match listed colours.
- Cart persistence, variant selection, guest/customer checkout, server-priced pending orders, unique order references, KES totals, and customer order history for orders placed while signed in.
- WhatsApp messages include selected items and checkout/delivery details. Opening WhatsApp does **not** confirm an order or payment.
- Customer registration/login uses bcrypt password hashes and signed tokens. Authenticated customers can save a wishlist. Password reset and email verification are not implemented.
- Owner dashboard supports product CRUD and image uploads, order status changes, review moderation, contact inbox, and editable business contact/location/hours/delivery settings. Admin routes require an admin token.
- Admin inventory is optional per product: a blank quantity means stock is untracked and must be confirmed, `0` means sold out, and positive values are total units across all sizes/colours. Pending orders reserve tracked units; eligible cancellations restore them, and reopening an order checks stock again.
- The protected admin summary reports order counts and KES revenue only for orders whose server-side payment status is `paid`. WhatsApp orders remain unpaid and never count as sales.
- Contact and newsletter submissions are validated and saved in SQLite. They are **not emailed**; newsletter sign-ups are recorded but no confirmation/marketing email is sent.
- Map defaults to Kitale, Kenya. The owner can change the map query or enter a precise Google Maps pin in admin settings.
- SEO page titles/descriptions, social preview metadata, local-business structured data, a B favicon/monogram, `robots.txt`, and optional sitemap generation.

## Configure before launch

- Admin: set a private `JWT_SECRET`, strong `ADMIN_PASSWORD`, and `ADMIN_EMAIL` in the server environment. Never expose them as `VITE_` variables.
- Production startup rejects a missing/weak default JWT secret, the sample admin email, or a short/default admin password. Keep these values in the hosting provider's secret manager.
- Delivery: enter a confirmed KES delivery charge in **Admin → Business settings**. Checkout remains unavailable until a delivery price is configured. Do not treat the business phone number as a Till, PayBill, or shortcode.
- Business details: hours, exact location, map pin, and delivery charge still require owner confirmation. Admin business settings are saved in SQLite and update the public contact information.
- Products: verify or replace all 207 seeded demonstration items, sample photos/prices/variants, and demonstration reviews. New sample rows are added idempotently without overwriting owner-managed products; their stock is untracked. The seeded products are intentionally not represented as real inventory.
- Email: add a trusted server-side email provider before claiming contact forms or newsletter sign-ups are delivered.
- Payments: M-Pesa STK Push, card payments, payment callbacks, and transaction verification are **not implemented or enabled**. `/api/payment-intents` fails closed. Before taking online payment, implement the Daraja sandbox and server-side callback verification using credentials in a secret manager. Obtain the correct shortcode/payment configuration from Safaricom; the supplied phone is only a contact number. Never collect or store card details here.
- Customer data: account password reset/email verification, profile/address editing, loyalty, coupon and referral programs, and data-retention processes still need implementation/review. The privacy and terms pages are starter drafts and should be checked for Kenyan legal compliance before production.
- Deployment: use HTTPS and persistent storage for the SQLite database and `uploads/`. The current `sql.js` adapter exports the whole database file on writes; run a single API instance with one persistent local volume. Do not mount the same SQLite file across multiple workers/instances or use ephemeral serverless storage. For a separate frontend/API, set `VITE_API_URL` at build time and `CORS_ORIGIN` to the exact frontend origin. For same-origin deployment, reverse-proxy `/api` and `/uploads` to Node. Configure SPA fallback to `index.html`.
- Sitemap: set `PUBLIC_SITE_URL` to the registered HTTPS domain before building; the prebuild script creates `dist/sitemap.xml` and adds its URL to `robots.txt`. Domain registration/availability has not been checked.
- Environment variables: server deployments need `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DATABASE_PATH` (persistent absolute path), and usually `PORT`, `CORS_ORIGIN`, and `NODE_ENV=production`. Configure `DELIVERY_FEE_KES` (or set the fee in Admin → Business settings) before enabling delivery checkout. Set verified `BUSINESS_*`, `WHATSAPP_PHONE`, `BUSINESS_MAP_QUERY`, `BUSINESS_HOURS`, and `INSTAGRAM_URL` values as needed. Frontend builds may need `VITE_API_URL` for a separate API and `PUBLIC_SITE_URL` for sitemap generation; the `VITE_*` business values are display defaults, not secrets. There are no payment-provider credentials to configure yet: `PAYMENTS_ENABLED` does not activate payments.

## Build and start

```powershell
npm.cmd run build
npm.cmd start
```

`npm.cmd run dev` starts both Vite and the API. `npm.cmd run build` creates the frontend in `dist/`; `npm.cmd start` starts the API. Configure a static host or reverse proxy for `dist/` and API routes in production.

Run `npm.cmd test` for the isolated API integration checks covering admin authorization, customer registration/login, stock reservations, order status transitions, summaries, and disabled payments. There is no dedicated lint script. Payment callbacks, provider-side transaction verification, email delivery, legal-policy review, customer email verification/password reset, and a production domain/hosting setup remain launch blockers.
