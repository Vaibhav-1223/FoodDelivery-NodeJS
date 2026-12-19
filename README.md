# Food Delivery Backend (Node.js + Express)

Node.js and Express conversion of the Spring Boot backend (`foodDelivery-backend`), using PostgreSQL via Sequelize, `bcryptjs` for password hashing, and `jsonwebtoken` (HS256) for stateless JWT authentication.

## Tech Stack

- **Runtime**: Node.js (>= 18)
- **Framework**: Express 4
- **Database / ORM**: PostgreSQL + Sequelize (matches Hibernate's exact table/column names: `users`, `product`, `orders`, `order_item`)
- **Auth**: JWT (HS256, 24h expiry) + bcryptjs

## Setup (Windows PowerShell)

1. Open the Node.js backend folder (make sure you are inside `foodDelivery-backend-node`, not the parent `food-delivery` folder):
   ```powershell
   cd C:\Users\vaibh\food-delivery\foodDelivery-backend-node
   ```

2. Install dependencies:
   ```powershell
   npm install
   ```

3. Create `.env` from `.env.example`:
   ```powershell
   Copy-Item .env.example .env
   ```
   > If you see `Cannot find path because .env.example does not exist`, confirm you ran step 1 (`cd C:\Users\vaibh\food-delivery\foodDelivery-backend-node`). You can verify with `Test-Path .env.example` (it should print `True`).

4. Open `.env` and fill in your PostgreSQL credentials and a strong `JWT_SECRET`:
   ```powershell
   notepad .env
   ```

5. Apply safe database migrations (creates missing tables without altering or dropping existing data):
   ```powershell
   npm run migrate
   ```

6. Start the server:
   ```powershell
   # Development (auto-reload)
   npm run dev

   # Production
   npm start
   ```

7. Run unit tests (uses mocked DB operations; no PostgreSQL required):
   ```powershell
   npm test
   ```

### Linux / macOS

```bash
cd foodDelivery-backend-node
npm install
cp .env.example .env
npm run dev
```

## Environment Variables

| Variable | Required | Default | Used In | Description |
| --- | --- | --- | --- | --- |
| `PORT` | No | `8080` | `src/server.js` | HTTP server port |
| `JWT_SECRET` | **Yes** | — | `src/server.js`, `src/utils/jwt.js` | HS256 JWT signing secret (use at least 32 chars) |
| `DB_URL` | Conditional* | — | `src/config/database.js` | PostgreSQL URL (`postgresql://...` or Spring Boot `jdbc:postgresql://...`) |
| `DATABASE_URL` | Conditional* | — | `src/config/database.js` | Alternate PostgreSQL URL (takes precedence over `DB_URL`) |
| `DB_USERNAME` | Conditional* | `postgres` (no-URL fallback) | `src/config/database.js` | PostgreSQL username (overrides URL username when set) |
| `DB_PASSWORD` | Conditional* | `""` (no-URL fallback) | `src/config/database.js` | PostgreSQL password (overrides URL password when set) |
| `DB_HOST` | Conditional* | `localhost` | `src/config/database.js` | Host used only when neither `DATABASE_URL` nor `DB_URL` is set |
| `DB_PORT` | Conditional* | `5432` | `src/config/database.js` | Port used only when neither `DATABASE_URL` nor `DB_URL` is set |
| `DB_NAME` | Conditional* | `postgres` | `src/config/database.js` | Database name used only when neither `DATABASE_URL` nor `DB_URL` is set |
| `DB_SSL` | No | `false` | `src/config/database.js` | Set to `true` to enable SSL (auto-enabled if `sslmode=require`, `verify-ca`, or `verify-full` is in the URL) |
| `NODE_ENV` | No | — | `src/config/database.js`, `src/app.js` | Set to `production` to disable SQL query logging and hide 500 error details |
| `CORS_ORIGINS` | No | `http://localhost:3000,http://localhost:5173` | `src/app.js` | Comma-separated list of allowed frontend origins (replaces wildcard `*`) |

\* Provide either `DATABASE_URL` / `DB_URL` (with `DB_USERNAME` and `DB_PASSWORD` if not embedded in the URL) or the individual `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, and `DB_PASSWORD` variables.

## API Endpoints

| Method | Endpoint | Auth Required | Description |
| --- | --- | --- | --- |
| `GET` | `/home` | Yes (Bearer JWT) | Health/demo check (`"Yash Window Working!!"`) |
| `POST` | `/api/auth/register` | No | Register a new user (`ROLE_USER`) |
| `POST` | `/api/auth/login` | No | Authenticate and return raw JWT string (24h HS256) |
| `GET` | `/api/auth/all` | Yes (`ROLE_ADMIN`) | List all users (password omitted; restricted to admins) |
| `GET` | `/api/products` | No | List all products |
| `POST` | `/api/products` | Yes (Bearer JWT) | Create a new product |
| `POST` | `/api/orders/checkout` | Yes (Bearer JWT) | Place an order with `{ items: [{ id, name, price, quantity }] }` |

## Notable Improvements Over the Original Spring Boot Code

- **Passwords excluded from JSON responses**: `User` uses a Sequelize `defaultScope` to omit `password` from `/api/auth/register`, `/api/auth/all`, and order responses.
- **No circular JSON serialization on orders**: `Order.items` serializes cleanly without embedding the parent `order` object back inside each item.
- **Transactional checkout**: Order creation and order items insertion execute inside a single PostgreSQL transaction.
- **Basic validation & error codes**: Returns `400` on missing required fields/empty cart, `401` on invalid credentials or missing/expired JWT, and `409` on duplicate email registration.
- **`POST /api/products` returns `201`** with the newly created product JSON instead of an empty body.

## Docker

```bash
docker build -t pizza-backend-node .
docker run -d --name pizza-backend-node --env-file .env -p 8080:8080 pizza-backend-node
```
