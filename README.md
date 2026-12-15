# TriAxis Tech Inventory

A web-based inventory management application built for managing IT products and equipment.

TriAxis Tech Inventory allows administrators to manage products, organize inventory by categories, track stock quantities, and monitor inventory through a dashboard.

**Live Demo:** https://triaxis-inventory.onrender.com

## Features

### Dashboard

- Overview of inventory statistics.
- Total products and categories.
- Low-stock item monitoring.

### Inventory Management

- Create, view, update, and delete inventory items.
- Search products by name.
- Filter products by category.
- Sort inventory records.
- Pagination for inventory listings.

### Category Management

- Create, view, update, and delete categories.
- Prevent deletion of categories that contain products.

### Admin Authentication

- Secure admin login and logout.
- Password hashing with bcrypt.
- Session-based authentication.
- Protected administrative routes.
- Login rate limiting.

### Security

- CSRF protection.
- Helmet security headers.
- Input validation.
- Parameterized SQL queries.
- Custom error pages.

## Tech Stack

### Backend

- Node.js
- Express.js
- PostgreSQL
- EJS

### Frontend

- HTML5
- CSS3
- EJS Templates

### Security & Middleware

- bcryptjs
- express-session
- connect-pg-simple
- express-rate-limit
- helmet
- csrf-sync
- express-validator

### Development Tools

- Git & GitHub
- dotenv
- nodemon
- Render (Deployment)

## Screenshots

### Dashboard

![Dashboard](screenshots/dashboard.png)

### Inventory

![Inventory](screenshots/inventory.png)

### Admin Login

![Admin Login](screenshots/login.png)

## Installation & Setup

Prerequisites

Make sure you have the following installed:

Node.js

PostgreSQL

Git

### 1. Clone the repository

```bash
git clone https://github.com/ZinThuAung-LAB/Triaxis_Inventory.git
cd triaxis-inventory
```

### 2. Install dependencies

npm install

### 3. Create the PostgreSQL database

Create a database named:

CREATE DATABASE triaxis_inventory;

### 4. Configure environment variables

Create a .env file in the project root directory and add the following:

DB_HOST=localhost
DB_PORT=5432
DB_USER=your_postgres_username
DB_PASSWORD=your_postgres_password
DB_NAME=triaxis_inventory
SESSION_SECRET=your_session_secret

Replace the example values with your own local PostgreSQL credentials.

`SESSION_SECRET` must be set before the application starts. In production, configure `DATABASE_URL` and `SESSION_SECRET` in the hosting provider's environment settings.

### 5. Set up database tables

For a new database, run `schema.sql` to create the categories, items, and admins tables. For an existing database, run `migrations/001_review_fixes.sql` instead. The migration stops if duplicate category names exist; resolve those duplicates before rerunning it.

Add an administrator account to the `admins` table. Store a bcrypt password hash in `password_hash`, never a plaintext password; the application does not provide public admin registration.

The session table is automatically created by connect-pg-simple when the application starts.

### 6. Start the application

Run the development server:

npm run dev

Or start the application in production mode:

npm start

### 7. Open the application

Visit:

http://localhost:3000

Run the automated checks with `npm test`.

## Environment Variables

| Variable         | Description                                             |
| ---------------- | ------------------------------------------------------- |
| `DB_HOST`        | PostgreSQL server hostname                              |
| `DB_PORT`        | PostgreSQL server port                                  |
| `DB_USER`        | Database username                                       |
| `DB_PASSWORD`    | Database password                                       |
| `DB_NAME`        | Database name                                           |
| `DATABASE_URL`   | Production PostgreSQL connection URL                    |
| `SESSION_SECRET` | Secret used to sign session cookies                     |
| `PGSSL_REJECT_UNAUTHORIZED` | Set to `false` only when the database provider uses an untrusted/self-signed certificate |
| `NODE_ENV`       | Application environment (`development` or `production`) |

## Deployment

The application is deployed on Render.

**Live Application:** https://triaxis-inventory.onrender.com

The production environment uses:

- Render Web Service
- Render PostgreSQL
- Environment variables for database connection and session security

Database TLS certificate verification is enabled by default. For external Render PostgreSQL connections, keep verification enabled. Render internal connections can use a private URL; if TLS verification fails because of an internal self-signed certificate, set `PGSSL_REJECT_UNAUTHORIZED=false` only for that connection. Render documents that internal URLs use a private network and internal TLS certificates are self-signed; external connections use Render-managed certificates. [Render connection guidance](https://render.com/docs/postgresql-creating-connecting).
