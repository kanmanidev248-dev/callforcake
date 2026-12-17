# Call for Cake — MERN rebuild

A rebuild of [callforcake.com](https://callforcake.com) (previously WordPress + WooCommerce) on **MongoDB, Express, React and Node.js**.
It keeps the original design (Dolcino theme colours, fonts and layout), the 44 cakes with their weight and egg/eggless prices, the six stores, the policy pages, and the checkout rules: delivery inside Coimbatore by PIN code, or pickup from a store, with a date and time slot, paid by cash on delivery or Razorpay.

```
callforcake/
├── client/   React 19 + Vite + TypeScript storefront and admin panel
└── server/   Express + Mongoose API (TypeScript), image uploads, seed data
```

## Run it locally

Requires Node.js 18.18 or newer.

```bash
npm run install:all     # installs root, server and client dependencies
npm run dev             # API on http://localhost:5000, site on http://localhost:5173
```

No database setup is needed for development. When `MONGO_URI` is empty, the server starts an embedded MongoDB that keeps its data in `server/.mongo-data`. On first start it loads the catalogue from `server/src/data/seed`.

**Admin panel:** http://localhost:5173/admin, signed in as `admin@callforcake.com` / `Admin@1234`. This development account is created only when `ADMIN_EMAIL` and `ADMIN_PASSWORD` are not set and `NODE_ENV` is not `production`.

## Configuration (`server/.env`)

Copy `server/.env.example` to `server/.env`. The settings that matter:

| Variable | Purpose |
| --- | --- |
| `MONGO_URI` | MongoDB connection string. **Required in production** (e.g. MongoDB Atlas). |
| `JWT_SECRET` | Long random string used to sign logins. **Set it in production**: without it, a random secret is used and everyone is logged out whenever the server restarts. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Admin account, created or updated at startup. |
| `CORS_ORIGINS` | Allowed site origins, comma-separated (only if the site and API are on different domains). |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Turn on Razorpay at checkout. Cash on delivery is always available. |
| `SMTP_*`, `MAIL_FROM`, `ORDERS_EMAIL` | Order confirmation e-mails to the customer and a copy to the shop. Optional. |

If the React site is hosted separately from the API, build it with `VITE_API_URL=https://api.example.com`.

## Production

```bash
npm run install:all
npm run build           # compiles server/dist and client/dist
npm start               # one Node process serves the API, the uploaded images and the React site
```

Put the app behind a reverse proxy (nginx, Caddy) with HTTPS. Keep `server/uploads/` on persistent storage, because images uploaded in the admin are saved there.

## What's in the admin panel

- **Dashboard:** revenue, orders, today's deliveries and pickups, recent orders.
- **Orders:** filter by status, search, change status and payment status (each change is logged in the order history).
- **Products:** add and edit cakes, upload and reorder images, set categories, and choose a single price or weight / egg-eggless variations (with a "generate variations" helper). Set the order in the shop and which cakes appear on the homepage.
- **Categories, Customers, Pages:** the About page and the four policy pages are edited as HTML.
- **Settings:** top-bar message, contact details and social links; homepage slider and section texts; stores and pickup locations; delivery PIN codes, charges, free-delivery threshold, preparation time, time slots and closed dates.

## Useful scripts

| Command | What it does |
| --- | --- |
| `npm run seed` | Reloads the catalogue from `server/src/data/seed`. **Replaces** products, categories, pages and site settings (any admin edits to them are lost); orders and customer accounts are kept. |
| `npm run import:woocommerce` | Pulls products, prices, images and pages again from the live WooCommerce site into the seed files. Add `-- --no-images` to skip images. |
| `npm run typecheck --prefix server` / `--prefix client` | TypeScript checks. |
