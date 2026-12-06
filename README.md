# Jobpilot

Job portal: candidates search and apply for jobs, employers publish vacancies and review applications,
administrators manage users, categories and reports.

**Stack:** React + Vite (frontend), plain PHP 8.1+ without frameworks (API), MySQL / MariaDB.

## Features

**Candidate**
- Job catalog with search, filters, sorting and pagination; job page with related jobs
- Company name on cards and the job page opens the company page
- **Recommendations:** desired category and skills in the profile. Jobs are scored
  (category 40% + share of matching skills 60%, skills are matched as whole words in the title,
  description and requirements). Catalog sorts by "Best match" by default, the home page shows
  "Recommended for you", the job page shows the match and which skills the job needs
- Apply with a PDF/DOC/DOCX resume, withdraw a pending application, read employer messages
- Saved jobs (bookmark on cards and the job page), notifications bell, change password, Remember Me

**Employer**
- Create, edit, close and delete jobs; views, applications and % applied per job
- Review applications, change status, download resumes, send a message to the candidate
- Notifications about new applications and moderation
- Company pages (`/companies/:id`): description, location, website, email and open jobs.
  The owner edits them right on the page ("Edit company")

**Administrator**
- Reports, users (search, filters, block / unblock), categories CRUD
- Job moderation: hide a job from the catalog (the employer cannot re-publish it)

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
| candidate | candidate@jobpilot.com                 | Main candidate: React skills, saved jobs, unread notification |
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
  database.sql         schema (12 tables) + test data
  api/                 one PHP file per resource, e.g. api/auth/login.php
frontend/
  src/api/request.js   the only place that calls fetch
  src/hooks/useFetch.js
  src/context/AuthContext.jsx
```

API responses are always `{ "ok": true, "data": ... }` or `{ "ok": false, "errors": { "field": "message" } }`
with a matching HTTP status code.

## Deployment

**Live site:** https://jobpilot-kbtu.freedev.app (InfinityFree; files in `jobpilot-kbtu.freedev.app/htdocs`).
Hosting database details are only in `backend/config.production.php`, which is not in Git.

### Update the site

1. Once: create `backend/config.production.php` (the script creates it from `config.example.php` if it is missing)
   and fill in the hosting database details. The password is on InfinityFree → MySQL Databases → MySQL Password.
   The file is in `.gitignore`.
2. Build:
   ```powershell
   powershell -ExecutionPolicy Bypass -File deploy/build.ps1
   ```
   It creates `deploy-build/`:
   - `jobpilot-site.zip` is the whole site: frontend build, `api/`, `init.php`, `helpers.php`, `config.php`,
     `uploads/` and the root `.htaccess`;
   - `database.sql` is the schema for the hosting: no `CREATE DATABASE` / `USE`, and every table is dropped
     and created again.
3. Files: InfinityFree → File Manager → `jobpilot-kbtu.freedev.app` → `htdocs` → **Upload & Unzip** → `jobpilot-site.zip`.
   Existing files are overwritten.
4. Database, only when `database.sql` changed: InfinityFree → MySQL Databases → **phpMyAdmin** → Import →
   `deploy-build/database.sql` → Import. **This resets all data on the live site to the test data.**
5. Open the site and press Ctrl+F5.

### What the root `.htaccess` does (`deploy/htaccess-root`)

- links like `/jobs/5` and `/companies/3` open the React app;
- `/api/...` serves only real files, so a missing endpoint returns 404 instead of the React page;
- `config.php`, `helpers.php` and `init.php` cannot be opened from the browser (403);
- `uploads/` has its own `.htaccess`: resumes are downloaded only through `api/dashboard/resume.php`.
