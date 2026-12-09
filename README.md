# Portfolio Backend (Node.js and Express)

This repository contains the backend API for my personal portfolio website. It powers three main areas:

1. **Video game collection management** (CRUD API backed by MongoDB)
2. **Contact form handling** (sends owner notification and visitor auto-reply via Brevo)
3. **Order checkout and payments** (Stripe Checkout sessions, webhook processing, email confirmations)

## What this backend does

### 1) Video game collection API
The app exposes REST endpoints under `/videoGames` to:
- Create a game
- List all games
- Fetch one game by `_id`
- Update a game by `_id`
- Delete a game by `_id`

Data stores in MongoDB via Mongoose using a `videoGames` collection.

### 2) Contact workflow
The `/contact` endpoint accepts a detailed portfolio contact form submission, validates required fields, and sends:
- An email notification to the site owner
- A thank-you auto-reply to the sender

It supports multiple contact fields (name, email, phone, message, subject, interests, preferences, etc.) and safely escapes HTML in email content.

### 3) Order and payment workflow
The order controller provides:
- Checkout session creation endpoints (`/order/checkout` and `/order/create-checkout-session`)
- A Stripe webhook endpoint (`/order/webhook`) to confirm paid sessions
- Transactional emails for order notifications and buyer confirmations

A server-side product catalog is used so pricing cannot be trusted from the frontend alone.

## Skills this project shows and builds

This project demonstrates and builds practical full-stack/backend skills in:

- **REST API design**: route structure, HTTP methods, status codes, and JSON responses
- **Backend architecture**: separation of concerns across controllers and models
- **Database modeling**: schema design and CRUD operations with Mongoose
- **Payments integration**: Stripe Checkout and secure webhook verification
- **Email automation**: transactional email flows through Brevo and Nodemailer
- **Input handling & security hygiene**: required field checks, metadata handling, and HTML escaping
- **Deployment workflow**: production service setup for Render
- **Environment-driven configuration**: secrets and runtime values in `.env`/platform env vars

## Tech used

### Runtime and framework
- **Node.js** (ES modules)
- **Express**

### Data layer
- **MongoDB**
- **Mongoose**

### Integrations
- **Stripe** (checkout and webhook events)
- **Brevo API** (contact emails)
- **Nodemailer** (SMTP mail transport)

### Middleware and tooling
- **cors**
- **dotenv**
- **Node.js watch mode** (development)

### Hosting/deployment
- **Render** (configured via `render.yaml`)

## Project structure

- `games-controller.mjs` – main Express app and game routes + registration for contact/order routes
- `games-model.mjs` – Mongoose schema and game data access methods
- `contact-controller.mjs` – `/contact` endpoint and email sending logic
- `order-controller.mjs` – order checkout routes and Stripe webhook/email flow
- `render.yaml` – Render service definition

## Local development

### Prerequisites
- Node.js 20.19+
- A MongoDB connection string
- Stripe keys (for payment flow)
- Brevo and/or SMTP credentials (for email flow)

### Install
```bash
npm install
```

### Run in development
```bash
npm run dev
```

### Run in production mode
```bash
npm start
```

The service runs on `process.env.PORT` (defaults to `3000`).

## Useful endpoints

- `GET /` – health/message route
- `POST /videoGames`
- `GET /videoGames`
- `GET /videoGames/:_id`
- `PUT /videoGames/:_id`
- `DELETE /videoGames/:_id`
- `POST /contact`
- `POST /order/checkout`
- `POST /order/create-checkout-session`
- `POST /order/webhook`

## Notes

- Stripe webhook route is intentionally registered before JSON body parsing so signature verification can use raw request bodies.
- CORS origins can be controlled with `SITE_ORIGIN` as a comma-separated env var.

## Collection access

Anyone can browse the collection. Creating, updating and deleting records requires an owner token in the `Authorization: Bearer <token>` header. Set `MONGODB_CONNECT_STRING` in the backend environment. The Render Blueprint generates a 32-byte Base64 `COLLECTION_WRITE_TOKEN` if the service has none. The owner can retrieve the token from the service's Environment page. On a manually managed service, set a random 32-byte token, for example with `openssl rand -hex 32`. Use HTTPS when sending it to a hosted API. With an empty or invalid token setting the collection is read-only.
