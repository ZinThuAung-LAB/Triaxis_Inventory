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

### 5. Set up database tables

Create the required database tables (categories, items, and admins) using the SQL schema provided in the project.

The session table is automatically created by connect-pg-simple when the application starts.

### 6. Start the application

Run the development server:

npm run dev

Or start the application in production mode:

npm start

### 7. Open the application

Visit:

http://localhost:3000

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
| `NODE_ENV`       | Application environment (`development` or `production`) |

## Deployment

The application is deployed on Render.

**Live Application:** https://triaxis-inventory.onrender.com

The production environment uses:

- Render Web Service
- Render PostgreSQL
- Environment variables for database connection and session security
