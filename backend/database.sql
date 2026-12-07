-- Jobpilot: схема базы и тестовые данные.
-- Импорт: phpMyAdmin → Import → этот файл. База пересоздаётся с нуля.
-- Пароль у всех тестовых пользователей: password123
-- На хостинге удалите строки DROP DATABASE / CREATE DATABASE / USE (раздел 14.2).

DROP DATABASE IF EXISTS jobpilot;
CREATE DATABASE jobpilot CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE jobpilot;

SET NAMES utf8mb4;

-- =====================================================================
-- СХЕМА
-- =====================================================================

-- 1. Пользователи (все роли в одной таблице)
CREATE TABLE users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  role          ENUM('candidate','employer','admin') NOT NULL DEFAULT 'candidate',
  first_name    VARCHAR(50)  NOT NULL,
  last_name     VARCHAR(50)  NOT NULL,
  email         VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  phone         VARCHAR(30)  NOT NULL DEFAULT '',
  location      VARCHAR(100) NOT NULL DEFAULT '',
  about         VARCHAR(1000) NOT NULL DEFAULT '',
  company_name  VARCHAR(120) NOT NULL DEFAULT '',
  desired_category_id INT UNSIGNED NULL DEFAULT NULL,  -- для рекомендаций (FK ниже, после categories)
  is_active     TINYINT(1)   NOT NULL DEFAULT 1,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

-- 2. Компании (работодатель может публиковать вакансии от нескольких компаний)
CREATE TABLE companies (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  employer_id INT UNSIGNED NOT NULL,
  name        VARCHAR(120) NOT NULL,
  description VARCHAR(2000) NOT NULL DEFAULT '',  -- страница компании; редактирует владелец
  location    VARCHAR(100)  NOT NULL DEFAULT '',
  website     VARCHAR(255)  NOT NULL DEFAULT '',
  email       VARCHAR(255)  NOT NULL DEFAULT '',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_company_per_employer (employer_id, name),
  CONSTRAINT fk_companies_employer FOREIGN KEY (employer_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. Категории (редактирует администратор)
CREATE TABLE categories (
  id   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(50) NOT NULL,
  name VARCHAR(80) NOT NULL,
  UNIQUE KEY uq_categories_slug (slug)
) ENGINE=InnoDB;

ALTER TABLE users
  ADD CONSTRAINT fk_users_desired_category FOREIGN KEY (desired_category_id)
      REFERENCES categories(id) ON DELETE SET NULL;

-- 4. Типы занятости (справочник, значения совпадают с EMPLOYMENT_TYPES во фронте)
CREATE TABLE employment_types (
  id   TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(30) NOT NULL,
  name VARCHAR(50) NOT NULL,
  UNIQUE KEY uq_types_slug (slug)
) ENGINE=InnoDB;

-- 5. Вакансии
CREATE TABLE jobs (
  id                 INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  employer_id        INT UNSIGNED NOT NULL,
  company_id         INT UNSIGNED NOT NULL,
  category_id        INT UNSIGNED NOT NULL,
  employment_type_id TINYINT UNSIGNED NOT NULL,
  title              VARCHAR(150) NOT NULL,
  salary_min         INT UNSIGNED NOT NULL,
  salary_max         INT UNSIGNED NOT NULL,
  location           VARCHAR(100) NOT NULL,
  description        TEXT NOT NULL,
  is_active          TINYINT(1) NOT NULL DEFAULT 1,
  is_blocked         TINYINT(1) NOT NULL DEFAULT 0,      -- скрыта администратором (тогда и is_active = 0)
  views_count        INT UNSIGNED NOT NULL DEFAULT 0,
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         DATETIME NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_jobs_salary CHECK (salary_min > 0 AND salary_min <= salary_max),
  CONSTRAINT fk_jobs_employer FOREIGN KEY (employer_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_jobs_company  FOREIGN KEY (company_id)  REFERENCES companies(id) ON DELETE CASCADE,
  CONSTRAINT fk_jobs_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
  CONSTRAINT fk_jobs_type     FOREIGN KEY (employment_type_id) REFERENCES employment_types(id) ON DELETE RESTRICT,
  KEY idx_jobs_filter (is_active, category_id, employment_type_id),
  KEY idx_jobs_created (created_at)
) ENGINE=InnoDB;

-- 6. Требования к вакансии (массив requirements во фронте)
CREATE TABLE job_requirements (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  job_id     INT UNSIGNED NOT NULL,
  text       VARCHAR(255) NOT NULL,
  sort_order TINYINT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT fk_requirements_job FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 7. Файлы резюме (сам файл лежит в backend/uploads под случайным именем)
CREATE TABLE resumes (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id       INT UNSIGNED NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_name   VARCHAR(64)  NOT NULL,
  mime_type     VARCHAR(100) NOT NULL,
  size_bytes    INT UNSIGNED NOT NULL,
  uploaded_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_resumes_stored (stored_name),
  CONSTRAINT fk_resumes_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8. Отклики
CREATE TABLE applications (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  job_id       INT UNSIGNED NOT NULL,
  user_id      INT UNSIGNED NOT NULL,
  resume_id    INT UNSIGNED NOT NULL,
  full_name    VARCHAR(100) NOT NULL,
  email        VARCHAR(255) NOT NULL,
  phone        VARCHAR(30)  NOT NULL,
  cover_letter TEXT NOT NULL,
  status       ENUM('pending','reviewed','accepted','rejected') NOT NULL DEFAULT 'pending',
  employer_comment VARCHAR(500) NOT NULL DEFAULT '',   -- сообщение работодателя соискателю
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_one_application_per_job (job_id, user_id),
  CONSTRAINT fk_applications_job    FOREIGN KEY (job_id)    REFERENCES jobs(id)    ON DELETE CASCADE,
  CONSTRAINT fk_applications_user   FOREIGN KEY (user_id)   REFERENCES users(id)   ON DELETE CASCADE,
  CONSTRAINT fk_applications_resume FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE RESTRICT,
  KEY idx_applications_status (status),
  KEY idx_applications_created (created_at)
) ENGINE=InnoDB;

-- 9. История смены статусов (пишется в транзакции вместе с applications)
CREATE TABLE application_status_history (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  application_id INT UNSIGNED NOT NULL,
  old_status     ENUM('pending','reviewed','accepted','rejected') NULL,
  new_status     ENUM('pending','reviewed','accepted','rejected') NOT NULL,
  changed_by     INT UNSIGNED NOT NULL,
  changed_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_history_application FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
  CONSTRAINT fk_history_user        FOREIGN KEY (changed_by)     REFERENCES users(id)        ON DELETE CASCADE
) ENGINE=InnoDB;

-- 10. Навыки соискателя (для рекомендаций): одна строка — один навык
CREATE TABLE user_skills (
  user_id INT UNSIGNED NOT NULL,
  skill   VARCHAR(40)  NOT NULL,
  PRIMARY KEY (user_id, skill),
  CONSTRAINT fk_skills_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 11. Сохранённые вакансии (избранное соискателя)
CREATE TABLE saved_jobs (
  user_id    INT UNSIGNED NOT NULL,
  job_id     INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, job_id),
  CONSTRAINT fk_saved_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_saved_job  FOREIGN KEY (job_id)  REFERENCES jobs(id)  ON DELETE CASCADE
) ENGINE=InnoDB;

-- 12. Уведомления (создаются при смене статуса отклика)
CREATE TABLE notifications (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id        INT UNSIGNED NOT NULL,
  application_id INT UNSIGNED NULL,
  message        VARCHAR(255) NOT NULL,
  is_read        TINYINT(1) NOT NULL DEFAULT 0,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notifications_user        FOREIGN KEY (user_id)        REFERENCES users(id)        ON DELETE CASCADE,
  CONSTRAINT fk_notifications_application FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
  KEY idx_notifications_user (user_id, is_read, created_at)
) ENGINE=InnoDB;

-- =====================================================================
-- ТЕСТОВЫЕ ДАННЫЕ
-- Даты считаются от момента импорта, поэтому отчёты «за 7/30 дней» не пустые.
-- =====================================================================

-- Хеш пароля password123
SET @pwd = '$2y$10$WQxuaacxodmTegOq59h5COC8qxKDFAJNzzUrAMEPFlg0tbfKdAQWa';

INSERT INTO users (id, role, first_name, last_name, email, password_hash, phone, location, about, company_name, is_active, created_at) VALUES
(1, 'candidate', 'Ivan',    'Petrov',     'candidate@jobpilot.com', @pwd, '+7 700 000 00 00', 'Almaty',   'Frontend developer',               '',               1, NOW() - INTERVAL 120 DAY),
(2, 'employer',  'Aigerim', 'Sadykova',   'employer@jobpilot.com',  @pwd, '+7 701 000 00 00', 'Almaty',   'HR manager',                       'Jobpilot Tech',  1, NOW() - INTERVAL 118 DAY),
(3, 'admin',     'Admin',   'Jobpilot',   'admin@jobpilot.com',     @pwd, '+7 702 000 00 00', 'Almaty',   'Platform administrator',           '',               1, NOW() - INTERVAL 125 DAY),
(4, 'employer',  'Yerlan',  'Bekov',      'hr@steppesoft.kz',       @pwd, '+7 705 111 22 33', 'Astana',   'Recruiter at Steppe Soft',         'Steppe Soft',    1, NOW() - INTERVAL 75 DAY),
(5, 'candidate', 'Dana',    'Nurlanova',  'dana@example.com',       @pwd, '+7 707 222 33 44', 'Astana',   'Java developer, 3 years',          '',               1, NOW() - INTERVAL 50 DAY),
(6, 'candidate', 'Arman',   'Tulegenov',  'arman@example.com',      @pwd, '+7 708 333 44 55', 'Almaty',   'Designer and illustrator',         '',               1, NOW() - INTERVAL 40 DAY),
(7, 'candidate', 'Blocked', 'User',       'blocked@example.com',    @pwd, '',                 'Shymkent', 'Account blocked by administrator', '',               0, NOW() - INTERVAL 20 DAY),
(8, 'employer',  'Saule',   'Akhmetova',  'saule@example.com',      @pwd, '+7 747 444 55 66', 'Karaganda','Small business owner',             'Saule Consulting', 1, NOW() - INTERVAL 5 DAY);

INSERT INTO categories (id, slug, name) VALUES
(1, 'design',      'Design'),
(2, 'development', 'Development'),
(3, 'marketing',   'Marketing'),
(4, 'finance',     'Finance'),
(5, 'healthcare',  'Healthcare'),
(6, 'management',  'Management'),
(7, 'education',   'Education');

INSERT INTO employment_types (id, slug, name) VALUES
(1, 'full_time',  'Full Time'),
(2, 'part_time',  'Part Time'),
(3, 'internship', 'Internship'),
(4, 'remote',     'Remote'),
(5, 'contract',   'Contract');

INSERT INTO companies (id, employer_id, name, description, location, website, email, created_at) VALUES
(1,  2, 'Google', 'Global technology company building search, cloud and AI products. Our Almaty team works on developer tools and localisation for Central Asia.', 'Almaty, Kazakhstan', 'https://about.google', 'careers@google.example', NOW() - INTERVAL 118 DAY),
(2,  2, 'Jobpilot', 'The job portal you are using right now. We connect candidates and employers across Kazakhstan.', 'Almaty, Kazakhstan', 'https://jobpilot.example', 'team@jobpilot.com', NOW() - INTERVAL 118 DAY),
(3,  2, 'Bright Studio', 'Small design studio: brand identity, product design and illustrations for startups.', 'Astana, Kazakhstan', 'https://brightstudio.example', 'hello@brightstudio.example', NOW() - INTERVAL 110 DAY),
(4,  2, 'Atlas Finance', 'Financial advisory and accounting services for small and medium businesses.', 'Almaty, Kazakhstan', '', 'hr@atlasfinance.example', NOW() - INTERVAL 100 DAY),
(5,  2, 'Care Plus', 'Network of private clinics with a focus on family medicine.', 'Shymkent, Kazakhstan', 'https://careplus.example', '', NOW() - INTERVAL 90 DAY),
(6,  2, 'Northstar Digital', 'Performance marketing agency: SEO, ads and analytics.', 'Remote', 'https://northstar.example', 'jobs@northstar.example', NOW() - INTERVAL 80 DAY),
(7,  2, 'Pixel Lab', '', '', '', '', NOW() - INTERVAL 70 DAY),
(8,  2, 'CloudBridge', 'Cloud infrastructure and DevOps consulting.', 'Almaty, Kazakhstan', 'https://cloudbridge.example', 'careers@cloudbridge.example', NOW() - INTERVAL 60 DAY),
(9,  4, 'Steppe Soft', 'Kazakh software company making ERP systems for retail and logistics.', 'Astana, Kazakhstan', 'https://steppesoft.example', 'hr@steppesoft.kz', NOW() - INTERVAL 75 DAY),
(10, 4, 'Nomad Logistics', 'Freight and warehouse operator with offices in five cities.', 'Karaganda, Kazakhstan', '', 'jobs@nomadlogistics.example', NOW() - INTERVAL 60 DAY);

-- category_id: 1 design, 2 development, 3 marketing, 4 finance, 5 healthcare, 6 management
-- employment_type_id: 1 full_time, 2 part_time, 3 internship, 4 remote, 5 contract
INSERT INTO jobs (id, employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, created_at) VALUES
(1, 2, 1, 1, 1, 'Senior UX Designer', 1500, 2500, 'Almaty, Kazakhstan',
 'Design accessible web experiences. Work with product managers and developers, interview users and turn research into clear interfaces.',
 1, NOW() - INTERVAL 40 DAY),
(2, 2, 2, 2, 4, 'Frontend Developer', 2200, 3500, 'Remote, Kazakhstan',
 'Build responsive React interfaces for our recruitment platform. Collaborate with designers, improve accessibility and maintain reusable components.',
 1, NOW() - INTERVAL 35 DAY),
(3, 2, 3, 3, 2, 'Marketing Assistant', 500, 900, 'Astana, Kazakhstan',
 'Support social media campaigns, prepare content calendars and track campaign results. Work part time alongside an experienced marketing team.',
 1, NOW() - INTERVAL 30 DAY),
(4, 2, 4, 4, 3, 'Finance Intern', 300, 600, 'Almaty, Kazakhstan',
 'Help prepare financial reports and check expense records. Learn budgeting and spreadsheet analysis with support from the finance team.',
 1, NOW() - INTERVAL 25 DAY),
(5, 2, 5, 5, 1, 'Healthcare Coordinator', 1000, 1600, 'Shymkent, Kazakhstan',
 'Coordinate appointments and support communication between patients and the clinic team. Keep schedules and administrative records organised.',
 1, NOW() - INTERVAL 20 DAY),
(6, 2, 6, 6, 5, 'Project Manager', 2500, 4000, 'Astana, Kazakhstan',
 'Plan a six-month website delivery project. Coordinate milestones, manage risks and keep stakeholders informed about progress and priorities.',
 1, NOW() - INTERVAL 6 DAY),
(7, 2, 7, 1, 3, 'Junior Graphic Designer', 400, 700, 'Karaganda, Kazakhstan',
 'Create graphics for digital campaigns and help maintain brand assets. Receive feedback from senior designers and develop your portfolio.',
 1, NOW() - INTERVAL 4 DAY),
(8, 2, 8, 2, 1, 'Backend PHP Developer', 1800, 3000, 'Almaty, Kazakhstan',
 'Develop PHP services and maintain MySQL data models. Collaborate with the frontend team, review code and improve application reliability.',
 1, NOW() - INTERVAL 2 DAY),
(9, 4, 9, 2, 1, 'Java Backend Engineer', 2000, 3200, 'Astana, Kazakhstan',
 'Design and maintain Java microservices for logistics clients. Write tests, take part in code review and help improve our CI pipeline.',
 1, NOW() - INTERVAL 15 DAY),
(10, 4, 9, 2, 4, 'QA Engineer', 1200, 2000, 'Remote, Kazakhstan',
 'Plan and run manual and automated tests for web applications. Report bugs clearly and work with developers to keep releases stable.',
 1, NOW() - INTERVAL 10 DAY),
(11, 4, 10, 6, 1, 'Logistics Manager', 1500, 2300, 'Almaty, Kazakhstan',
 'Manage delivery routes and warehouse partners across Kazakhstan. Track KPIs, negotiate with carriers and lead a team of five coordinators.',
 1, NOW() - INTERVAL 5 DAY),
(12, 4, 10, 4, 2, 'Accountant', 800, 1200, 'Almaty, Kazakhstan',
 'Keep the books for a mid-size logistics company, prepare monthly reports and work with external auditors. The position is currently closed.',
 0, NOW() - INTERVAL 50 DAY);

INSERT INTO job_requirements (job_id, text, sort_order) VALUES
(1, '3+ years of UX experience', 1), (1, 'Figma', 2), (1, 'User research', 3),
(2, 'React and JavaScript', 1), (2, 'HTML and CSS', 2), (2, 'Git', 3),
(3, 'Clear written communication', 1), (3, 'Basic analytics', 2), (3, 'Social media skills', 3),
(4, 'Finance student or recent graduate', 1), (4, 'Excel basics', 2), (4, 'Attention to detail', 3),
(5, 'Customer service experience', 1), (5, 'Organisation skills', 2), (5, 'Confidentiality', 3),
(6, '2+ years of project management', 1), (6, 'Agile delivery', 2), (6, 'Stakeholder communication', 3),
(7, 'Design portfolio', 1), (7, 'Figma basics', 2), (7, 'Typography basics', 3),
(8, 'PHP', 1), (8, 'MySQL', 2), (8, 'REST fundamentals', 3),
(9, 'Java 17 and Spring Boot', 1), (9, 'SQL databases', 2), (9, 'Unit testing', 3),
(10, 'Test case design', 1), (10, 'Basic automation (Playwright or Selenium)', 2), (10, 'Attention to detail', 3),
(11, '3+ years in logistics', 1), (11, 'Team leadership', 2), (11, 'Negotiation skills', 3),
(12, '1C or similar accounting software', 1), (12, 'Tax reporting', 2), (12, 'Accuracy', 3);

-- Файлы seed_*.pdf / .docx лежат в backend/uploads (добавляет Участник 2)
INSERT INTO resumes (id, user_id, original_name, stored_name, mime_type, size_bytes, uploaded_at) VALUES
(1, 1, 'ivan_petrov_cv.pdf',      'seed_ivan_cv.pdf',      'application/pdf', 48213, NOW() - INTERVAL 12 DAY),
(2, 1, 'ivan_petrov_resume.docx', 'seed_ivan_resume.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 21504, NOW() - INTERVAL 8 DAY),
(3, 5, 'dana_nurlanova_cv.pdf',   'seed_dana_cv.pdf',      'application/pdf', 53120, NOW() - INTERVAL 15 DAY),
(4, 6, 'arman_tulegenov_cv.pdf',  'seed_arman_cv.pdf',     'application/pdf', 61877, NOW() - INTERVAL 9 DAY);

INSERT INTO applications (id, job_id, user_id, resume_id, full_name, email, phone, cover_letter, status, created_at) VALUES
(1, 1,  1, 1, 'Ivan Petrov',     'candidate@jobpilot.com', '+7 700 000 00 00', 'Hello! I am interested in this position and have relevant experience.', 'pending',  NOW() - INTERVAL 12 DAY),
(2, 3,  1, 1, 'Ivan Petrov',     'candidate@jobpilot.com', '+7 700 000 00 00', 'Good day! I would be happy to join your team.',                         'reviewed', NOW() - INTERVAL 10 DAY),
(3, 5,  1, 2, 'Ivan Petrov',     'candidate@jobpilot.com', '+7 700 000 00 00', 'Hello! Please consider my application for this role.',                  'accepted', NOW() - INTERVAL 8 DAY),
(4, 2,  5, 3, 'Dana Nurlanova',  'dana@example.com',       '+7 707 222 33 44', 'I have three years of experience with modern web development.',         'rejected', NOW() - INTERVAL 15 DAY),
(5, 8,  5, 3, 'Dana Nurlanova',  'dana@example.com',       '+7 707 222 33 44', 'I enjoy backend work and would like to grow as a PHP developer.',        'pending',  NOW() - INTERVAL 1 DAY),
(6, 9,  5, 3, 'Dana Nurlanova',  'dana@example.com',       '+7 707 222 33 44', 'Java is my main language, I would love to join Steppe Soft.',            'reviewed', NOW() - INTERVAL 3 DAY),
(7, 1,  6, 4, 'Arman Tulegenov', 'arman@example.com',      '+7 708 333 44 55', 'My portfolio includes several UX case studies for fintech products.',   'accepted', NOW() - INTERVAL 9 DAY),
(8, 2,  6, 4, 'Arman Tulegenov', 'arman@example.com',      '+7 708 333 44 55', 'I can also help with frontend tasks, React is my second skill.',        'pending',  NOW() - INTERVAL 6 DAY),
(9, 10, 6, 4, 'Arman Tulegenov', 'arman@example.com',      '+7 708 333 44 55', 'I am detail-oriented and would like to start a career in QA.',          'pending',  NOW() - INTERVAL 2 DAY);

-- История: первая запись (NULL → pending) делает соискатель, дальше — работодатель вакансии
INSERT INTO application_status_history (application_id, old_status, new_status, changed_by, changed_at) VALUES
(1, NULL,       'pending',  1, NOW() - INTERVAL 12 DAY),
(2, NULL,       'pending',  1, NOW() - INTERVAL 10 DAY),
(2, 'pending',  'reviewed', 2, NOW() - INTERVAL 9 DAY),
(3, NULL,       'pending',  1, NOW() - INTERVAL 8 DAY),
(3, 'pending',  'reviewed', 2, NOW() - INTERVAL 7 DAY),
(3, 'reviewed', 'accepted', 2, NOW() - INTERVAL 5 DAY),
(4, NULL,       'pending',  5, NOW() - INTERVAL 15 DAY),
(4, 'pending',  'rejected', 2, NOW() - INTERVAL 13 DAY),
(5, NULL,       'pending',  5, NOW() - INTERVAL 1 DAY),
(6, NULL,       'pending',  5, NOW() - INTERVAL 3 DAY),
(6, 'pending',  'reviewed', 4, NOW() - INTERVAL 2 DAY),
(7, NULL,       'pending',  6, NOW() - INTERVAL 9 DAY),
(7, 'pending',  'reviewed', 2, NOW() - INTERVAL 8 DAY),
(7, 'reviewed', 'accepted', 2, NOW() - INTERVAL 4 DAY),
(8, NULL,       'pending',  6, NOW() - INTERVAL 6 DAY),
(9, NULL,       'pending',  6, NOW() - INTERVAL 2 DAY);

-- Предпочтения соискателей для рекомендаций
UPDATE users SET desired_category_id = 2 WHERE id IN (1, 5);   -- Ivan, Dana: development
UPDATE users SET desired_category_id = 1 WHERE id = 6;         -- Arman: design

INSERT INTO user_skills (user_id, skill) VALUES
(1, 'React'), (1, 'JavaScript'), (1, 'HTML'), (1, 'CSS'), (1, 'Git'),
(5, 'Java'), (5, 'SQL'), (5, 'Spring Boot'), (5, 'PHP'),
(6, 'Figma'), (6, 'UX'), (6, 'Typography');

-- Просмотры вакансий
UPDATE jobs SET views_count = ELT(id, 214, 187, 96, 58, 73, 41, 35, 22, 64, 49, 27, 110);

-- Дополнительные вакансии (20 шт). Без явных id: этот блок можно выполнить и на живой базе,
-- не сбрасывая её (phpMyAdmin → SQL). Требования привязываются через LAST_INSERT_ID().

INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, views_count, created_at) VALUES
(2, 1, 2, 1, 'Senior React Developer', 3000, 4500, 'Almaty, Kazakhstan', 'Lead the frontend of our developer tools. Build React and TypeScript interfaces, review code and mentor two junior developers.', 1, 236, NOW() - INTERVAL 3 DAY);
SET @job_id = LAST_INSERT_ID();
INSERT INTO job_requirements (job_id, text, sort_order) VALUES (@job_id, '5+ years with React', 1), (@job_id, 'TypeScript', 2), (@job_id, 'Redux or React Query', 3);

INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, views_count, created_at) VALUES
(2, 1, 1, 4, 'Product Designer', 2000, 3200, 'Remote, Kazakhstan', 'Own the design of new product features from research to final mockups. Work closely with engineers and product managers.', 1, 148, NOW() - INTERVAL 9 DAY);
SET @job_id = LAST_INSERT_ID();
INSERT INTO job_requirements (job_id, text, sort_order) VALUES (@job_id, 'Figma', 1), (@job_id, 'Design systems', 2), (@job_id, 'User research', 3);

INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, views_count, created_at) VALUES
(2, 2, 2, 4, 'Node.js Developer', 2200, 3400, 'Remote, Kazakhstan', 'Build the REST API behind our job portal. Design database tables, write tests and keep the service fast and reliable.', 1, 121, NOW() - INTERVAL 12 DAY);
SET @job_id = LAST_INSERT_ID();
INSERT INTO job_requirements (job_id, text, sort_order) VALUES (@job_id, 'Node.js', 1), (@job_id, 'REST APIs', 2), (@job_id, 'PostgreSQL or MySQL', 3);

INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, views_count, created_at) VALUES
(2, 2, 3, 1, 'SEO Specialist', 900, 1500, 'Almaty, Kazakhstan', 'Grow organic traffic for our job portal. Research keywords, improve page content and track results in analytics tools.', 1, 77, NOW() - INTERVAL 18 DAY);
SET @job_id = LAST_INSERT_ID();
INSERT INTO job_requirements (job_id, text, sort_order) VALUES (@job_id, 'Google Analytics', 1), (@job_id, 'Keyword research', 2), (@job_id, 'Basic HTML', 3);

INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, views_count, created_at) VALUES
(2, 3, 1, 2, 'UI Illustrator', 600, 1000, 'Astana, Kazakhstan', 'Draw illustrations and icons for websites and mobile apps of our clients. Part-time work with flexible hours.', 1, 64, NOW() - INTERVAL 7 DAY);
SET @job_id = LAST_INSERT_ID();
INSERT INTO job_requirements (job_id, text, sort_order) VALUES (@job_id, 'Illustration portfolio', 1), (@job_id, 'Figma or Illustrator', 2), (@job_id, 'Attention to style', 3);

INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, views_count, created_at) VALUES
(2, 3, 3, 5, 'Content Writer', 500, 900, 'Remote, Kazakhstan', 'Write blog posts, case studies and social media texts for design studio clients. Three-month contract with possible extension.', 1, 53, NOW() - INTERVAL 22 DAY);
SET @job_id = LAST_INSERT_ID();
INSERT INTO job_requirements (job_id, text, sort_order) VALUES (@job_id, 'Excellent English', 1), (@job_id, 'SEO writing basics', 2), (@job_id, 'Meeting deadlines', 3);

INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, views_count, created_at) VALUES
(2, 4, 4, 1, 'Financial Analyst', 1500, 2400, 'Almaty, Kazakhstan', 'Prepare financial models and monthly reports for small business clients. Present findings to managers and suggest improvements.', 1, 98, NOW() - INTERVAL 14 DAY);
SET @job_id = LAST_INSERT_ID();
INSERT INTO job_requirements (job_id, text, sort_order) VALUES (@job_id, 'Excel and financial modelling', 1), (@job_id, 'Accounting basics', 2), (@job_id, 'Presentation skills', 3);

INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, views_count, created_at) VALUES
(2, 4, 4, 1, 'Junior Accountant', 700, 1100, 'Almaty, Kazakhstan', 'Process invoices, reconcile bank statements and help the senior accountant with monthly closing.', 1, 45, NOW() - INTERVAL 33 DAY);
SET @job_id = LAST_INSERT_ID();
INSERT INTO job_requirements (job_id, text, sort_order) VALUES (@job_id, 'Accounting degree', 1), (@job_id, '1C basics', 2), (@job_id, 'Accuracy', 3);

INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, views_count, created_at) VALUES
(2, 5, 5, 1, 'Registered Nurse', 900, 1400, 'Shymkent, Kazakhstan', 'Care for patients in our family medicine clinic. Assist doctors, keep medical records and advise patients on treatment.', 1, 88, NOW() - INTERVAL 11 DAY);
SET @job_id = LAST_INSERT_ID();
INSERT INTO job_requirements (job_id, text, sort_order) VALUES (@job_id, 'Nursing licence', 1), (@job_id, 'Patient care experience', 2), (@job_id, 'Communication skills', 3);

INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, views_count, created_at) VALUES
(2, 5, 5, 2, 'Medical Receptionist', 450, 700, 'Shymkent, Kazakhstan', 'Welcome patients, manage appointments and answer phone calls. Evening shifts, part time.', 1, 39, NOW() - INTERVAL 5 DAY);
SET @job_id = LAST_INSERT_ID();
INSERT INTO job_requirements (job_id, text, sort_order) VALUES (@job_id, 'Customer service', 1), (@job_id, 'Scheduling software', 2), (@job_id, 'Kazakh and Russian', 3);

INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, views_count, created_at) VALUES
(2, 6, 3, 1, 'Digital Marketing Manager', 1600, 2600, 'Almaty, Kazakhstan', 'Plan and run paid advertising campaigns for our clients. Manage budgets, analyse results and report to clients every month.', 1, 132, NOW() - INTERVAL 16 DAY);
SET @job_id = LAST_INSERT_ID();
INSERT INTO job_requirements (job_id, text, sort_order) VALUES (@job_id, 'Google Ads and Meta Ads', 1), (@job_id, 'Campaign analytics', 2), (@job_id, 'Team coordination', 3);

INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, views_count, created_at) VALUES
(2, 6, 3, 3, 'Marketing Intern', 250, 450, 'Almaty, Kazakhstan', 'Help the marketing team with social media posts, competitor research and campaign reports. Great start for students.', 1, 71, NOW() - INTERVAL 2 DAY);
SET @job_id = LAST_INSERT_ID();
INSERT INTO job_requirements (job_id, text, sort_order) VALUES (@job_id, 'Marketing student', 1), (@job_id, 'Social media skills', 2), (@job_id, 'Willingness to learn', 3);

INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, views_count, created_at) VALUES
(2, 7, 1, 5, 'Motion Designer', 1200, 2000, 'Karaganda, Kazakhstan', 'Create animated videos and interface animations for game art projects. Six-month contract.', 1, 58, NOW() - INTERVAL 27 DAY);
SET @job_id = LAST_INSERT_ID();
INSERT INTO job_requirements (job_id, text, sort_order) VALUES (@job_id, 'After Effects', 1), (@job_id, 'Animation principles', 2), (@job_id, 'Showreel', 3);

INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, views_count, created_at) VALUES
(2, 8, 2, 1, 'DevOps Engineer', 2800, 4200, 'Almaty, Kazakhstan', 'Maintain cloud infrastructure for our clients. Automate deployments, monitor services and improve security.', 1, 175, NOW() - INTERVAL 8 DAY);
SET @job_id = LAST_INSERT_ID();
INSERT INTO job_requirements (job_id, text, sort_order) VALUES (@job_id, 'Docker and Linux', 1), (@job_id, 'CI/CD pipelines', 2), (@job_id, 'AWS or Azure', 3);

INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, views_count, created_at) VALUES
(2, 8, 2, 3, 'Junior Web Developer', 500, 900, 'Almaty, Kazakhstan', 'Three-month paid internship in web development. Build pages with HTML, CSS and JavaScript under the guidance of senior developers.', 1, 92, NOW() - INTERVAL 1 DAY);
SET @job_id = LAST_INSERT_ID();
INSERT INTO job_requirements (job_id, text, sort_order) VALUES (@job_id, 'HTML and CSS', 1), (@job_id, 'JavaScript basics', 2), (@job_id, 'Git', 3);

INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, views_count, created_at) VALUES
(4, 9, 2, 1, 'Python Developer', 2000, 3200, 'Astana, Kazakhstan', 'Develop data processing services for our ERP system. Write clean Python code, tests and documentation.', 1, 104, NOW() - INTERVAL 19 DAY);
SET @job_id = LAST_INSERT_ID();
INSERT INTO job_requirements (job_id, text, sort_order) VALUES (@job_id, 'Python 3', 1), (@job_id, 'SQL', 2), (@job_id, 'Django or FastAPI', 3);

INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, views_count, created_at) VALUES
(4, 9, 6, 1, 'Scrum Master', 2200, 3000, 'Astana, Kazakhstan', 'Lead two development teams through Scrum ceremonies, remove blockers and help the teams deliver on time.', 1, 67, NOW() - INTERVAL 24 DAY);
SET @job_id = LAST_INSERT_ID();
INSERT INTO job_requirements (job_id, text, sort_order) VALUES (@job_id, 'Scrum certification', 1), (@job_id, '2+ years as Scrum Master', 2), (@job_id, 'Jira', 3);

INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, views_count, created_at) VALUES
(4, 10, 6, 1, 'Warehouse Supervisor', 900, 1300, 'Karaganda, Kazakhstan', 'Supervise daily warehouse operations and a team of ten workers. Control stock accuracy and safety rules.', 1, 49, NOW() - INTERVAL 13 DAY);
SET @job_id = LAST_INSERT_ID();
INSERT INTO job_requirements (job_id, text, sort_order) VALUES (@job_id, 'Warehouse experience', 1), (@job_id, 'Team leadership', 2), (@job_id, 'Inventory software', 3);

INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, views_count, created_at) VALUES
(2, 2, 7, 2, 'Programming Tutor', 400, 800, 'Almaty, Kazakhstan', 'Teach programming basics to school students in small groups. Evening and weekend classes.', 1, 83, NOW() - INTERVAL 6 DAY);
SET @job_id = LAST_INSERT_ID();
INSERT INTO job_requirements (job_id, text, sort_order) VALUES (@job_id, 'JavaScript or Python', 1), (@job_id, 'Teaching or mentoring experience', 2), (@job_id, 'Patience', 3);

INSERT INTO jobs (employer_id, company_id, category_id, employment_type_id, title, salary_min, salary_max, location, description, is_active, views_count, created_at) VALUES
(2, 1, 7, 4, 'Online Course Creator', 1000, 1800, 'Remote, Kazakhstan', 'Create video lessons and practice tasks for an online course about web development.', 1, 61, NOW() - INTERVAL 29 DAY);
SET @job_id = LAST_INSERT_ID();
INSERT INTO job_requirements (job_id, text, sort_order) VALUES (@job_id, 'Experience in web development', 1), (@job_id, 'Video recording basics', 2), (@job_id, 'Clear explanations', 3);

-- Сообщения работодателя к уже рассмотренным откликам
UPDATE applications SET employer_comment = 'Thank you! We will call you on Monday to discuss the offer.' WHERE id = 3;
UPDATE applications SET employer_comment = 'Your portfolio is great. HR will send the contract this week.' WHERE id = 7;
UPDATE applications SET employer_comment = 'Thank you for applying. We chose a candidate with more React experience.' WHERE id = 4;

INSERT INTO saved_jobs (user_id, job_id, created_at) VALUES
(1, 2, NOW() - INTERVAL 3 DAY),
(1, 8, NOW() - INTERVAL 1 DAY),
(5, 9, NOW() - INTERVAL 4 DAY);

INSERT INTO notifications (user_id, application_id, message, is_read, created_at) VALUES
(1, 2, 'Your application for "Marketing Assistant" was reviewed.',     1, NOW() - INTERVAL 9 DAY),
(1, 3, 'Your application for "Healthcare Coordinator" was reviewed.',  1, NOW() - INTERVAL 7 DAY),
(1, 3, 'Your application for "Healthcare Coordinator" was accepted.',  0, NOW() - INTERVAL 5 DAY),
(5, 4, 'Your application for "Frontend Developer" was rejected.',      1, NOW() - INTERVAL 13 DAY),
(5, 6, 'Your application for "Java Backend Engineer" was reviewed.',   0, NOW() - INTERVAL 2 DAY),
(6, 7, 'Your application for "Senior UX Designer" was reviewed.',      1, NOW() - INTERVAL 8 DAY),
(6, 7, 'Your application for "Senior UX Designer" was accepted.',      0, NOW() - INTERVAL 4 DAY);
