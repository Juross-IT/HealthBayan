# HealthBayan+

A simple functioning website and database for **HealthBayan+: AI-Assisted Community Health System for Barangay Health Workers** (based on the University of Cebu capstone proposal).

## Features

- **Login** — Role-based access (Admin, BHW). Default users: `admin` / `bhw` with password `healthbayan123`
- **Dashboard** — Total patients, total visits, counts by category (Child, Maternal, Elderly), recent visits
- **Patients** — List, search, filter by category, add patient (name, DOB, gender, category), record visit (date, summary, weight, height, blood pressure, notes)
- **Database** — SQLite with tables: `roles`, `users`, `patients`, `visits`, `ai_questions`, `ai_answers`, `recommendations`, `documents`, `auditlogs` (schema from the proposal Data Dictionary)

## Setup

1. Install dependencies:
   ```bash
   cd HealthBayan
   npm install
   ```

2. Initialize the database (creates tables and seed users):
   ```bash
   npm run init-db
   ```

3. Start the server:
   ```bash
   npm start
   ```

4. Open in browser: **http://localhost:3000**

   - Login with **admin** / **healthbayan123** or **bhw** / **healthbayan123**

## Tech stack

- **Backend:** Node.js, Express, session-based auth, bcrypt for passwords
- **Database:** SQLite (via better-sqlite3), stored in `data/healthbayan.db`
- **Frontend:** HTML, CSS, JavaScript (no framework)

## Project structure

```
HealthBayan/
├── data/
│   └── healthbayan.db    (created after npm run init-db)
├── public/
│   ├── css/style.css
│   ├── login.html
│   ├── dashboard.html
│   └── patients.html
├── scripts/
│   └── init-db.js
├── server.js
├── package.json
└── README.md
```
