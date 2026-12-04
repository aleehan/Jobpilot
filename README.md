# Jobpilot

Job portal: candidates search and apply for jobs, employers publish vacancies and review applications,
administrators manage users, categories and reports.

**Stack:** React + Vite (frontend), plain PHP 8.1+ without frameworks (API), MySQL / MariaDB.

## Local setup (Windows + XAMPP)

1. Install [XAMPP](https://www.apachefriends.org/). In XAMPP Control Panel start **MySQL** only (Apache is not needed).
2. Open http://localhost/phpmyadmin → **Import** → choose `backend/database.sql` → **Go**.
   The `jobpilot` database is created from scratch with test data.
3. Copy the config:
   ```powershell
   Copy-Item backend/config.example.php backend/config.php
   ```
   XAMPP uses `root` without a password by default, so nothing needs to change.
4. Start the PHP server from the repository root and keep the terminal open:
   ```powershell
   C:\xampp\php\php.exe -d upload_max_filesize=6M -d post_max_size=8M -S localhost:8000 -t backend
   ```
   Check: http://localhost:8000/api/home.php should return JSON.
5. In a second terminal start the frontend:
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
   Open http://localhost:5173. Vite proxies `/api` to `localhost:8000`, so the session cookie works without CORS.

> Test data dates are relative to the import time (`NOW() - INTERVAL n DAY`).
> Re-import `database.sql` before a demo so "last 7 / 30 days" reports are not empty.

## Test accounts

Password for every account: `password123`

| Role      | Email                                  | Purpose                                         |
|-----------|----------------------------------------|-------------------------------------------------|
| candidate | candidate@jobpilot.com                 | Main candidate, 3 applications                  |
| employer  | employer@jobpilot.com                  | Main employer, 8 jobs                           |
| admin     | admin@jobpilot.com                     | Administrator                                   |
| employer  | hr@steppesoft.kz                       | Second employer: other employers' jobs are hidden |
| candidate | dana@example.com, arman@example.com    | Extra candidates for statistics                 |
| candidate | blocked@example.com                    | Blocked account: login is refused               |
| employer  | saule@example.com                      | Employer without jobs: empty states             |

## Project structure

```
backend/
  config.example.php   copy to config.php (config.php is not in Git)
  init.php             required by every endpoint: session, JSON headers, error handler
  helpers.php          db(), json_response(), require_role(), format_*() ...
  database.sql         schema (9 tables) + test data
  api/                 one PHP file per resource, e.g. api/auth/login.php
frontend/
  src/api/request.js   the only place that calls fetch
  src/hooks/useFetch.js
  src/context/AuthContext.jsx
```

API responses are always `{ "ok": true, "data": ... }` or `{ "ok": false, "errors": { "field": "message" } }`
with a matching HTTP status code.

## Deployment

1. Create a MySQL database on the hosting and import `backend/database.sql` in its phpMyAdmin.
   Remove the `DROP DATABASE`, `CREATE DATABASE` and `USE` lines first: the hosting database already exists.
2. `cd frontend && npm run build`.
3. Upload to the site root (`htdocs` / `public_html`): the contents of `frontend/dist`, the `backend/api` folder,
   `backend/init.php`, `backend/helpers.php`, `backend/config.php` (with the hosting DB credentials)
   and `backend/uploads` with its `.htaccess`. Do not upload `database.sql`.
4. Add `.htaccess` to the site root so links like `/jobs/5` open the React app:
   ```apache
   RewriteEngine On
   RewriteCond %{REQUEST_FILENAME} !-f
   RewriteCond %{REQUEST_FILENAME} !-d
   RewriteRule ^ index.html [L]
   ```
