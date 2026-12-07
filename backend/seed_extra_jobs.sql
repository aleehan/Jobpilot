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
