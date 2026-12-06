import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { useFetch } from "../../hooks/useFetch.js";
import { deleteJob, getMyJobs, getStats } from "../../api/dashboard.js";
import Button from "../../components/Button/Button.jsx";
import StatCard from "../../components/StatCard/StatCard.jsx";
import Modal from "../../components/Modal/Modal.jsx";
import Loader from "../../components/Loader/Loader.jsx";
import Alert from "../../components/Alert/Alert.jsx";
import DashboardSidebar from "../../components/DashboardSidebar/DashboardSidebar.jsx";
import { EMPLOYMENT_TYPES } from "../../utils/constants.js";
import "./DashboardPage.css";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

function DashboardPage() {
  const { user } = useAuth();
  const location = useLocation();

  const jobsState = useFetch(() => getMyJobs(), []);
  const statsState = useFetch(() => getStats(), []);

  const [deleteId, setDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);
  // Сообщение может прийти со страницы формы: «вакансия сохранена»
  const [notice, setNotice] = useState(() =>
    location.state?.notice ? { type: "success", message: location.state.notice } : null,
  );

  const jobs = jobsState.data ?? [];
  const stats = statsState.data;
  const selectedJob = jobs.find((job) => job.id === deleteId);

  async function confirmDelete() {
    if (!selectedJob) return;
    setDeleting(true);
    const result = await deleteJob(selectedJob.id);
    setDeleting(false);
    setDeleteId(null);

    if (!result.ok) {
      setNotice({ type: "error", message: result.errors.form || "Could not delete the job" });
      return;
    }
    setNotice({ type: "success", message: `“${selectedJob.title}” was deleted.` });
    // Таблица и цифры обновляются без перезагрузки страницы
    jobsState.reload();
    statsState.reload();
  }

  function renderStats() {
    if (statsState.loading && !stats) return <Loader label="Loading statistics..." />;
    if (statsState.errors.form) {
      return <Alert type="error" message={statsState.errors.form} onRetry={statsState.reload} />;
    }
    const cards = [
      { value: stats.total_jobs, label: "Total jobs", icon: "briefcase" },
      { value: stats.active_jobs, label: "Active jobs", icon: "briefcase" },
      { value: stats.total_applications, label: "Total applications", icon: "users" },
      { value: stats.pending_applications, label: "Pending applications", icon: "users" },
    ];
    const maxPerDay = Math.max(1, ...stats.applications_by_day.map((item) => item.applications));

    return (
      <>
        <div className="dashboard-page__stats">
          {cards.map((card) => (
            <StatCard key={card.label} {...card} />
          ))}
        </div>
        <div className="dashboard-page__insights">
          <section className="dashboard-page__insight" aria-labelledby="avg-salary-title">
            <h2 className="dashboard-page__insight-title" id="avg-salary-title">
              Average salary
            </h2>
            <p className="dashboard-page__insight-value">
              {stats.total_jobs > 0 ? money.format(stats.avg_salary) : "—"}
            </p>
            <p className="dashboard-page__meta">Middle of the range across all your jobs</p>
          </section>
          <section className="dashboard-page__insight" aria-labelledby="by-day-title">
            <h2 className="dashboard-page__insight-title" id="by-day-title">
              Applications in the last 30 days
            </h2>
            {stats.applications_by_day.length === 0 ? (
              <p className="dashboard-page__meta">No applications in the last 30 days.</p>
            ) : (
              <ul className="dashboard-page__days">
                {stats.applications_by_day.map((item) => (
                  <li className="dashboard-page__day" key={item.day}>
                    <span className="dashboard-page__day-label">{item.day}</span>
                    <span className="dashboard-page__day-bar" aria-hidden="true">
                      <span
                        className="dashboard-page__day-fill"
                        style={{ width: `${(item.applications / maxPerDay) * 100}%` }}
                      />
                    </span>
                    <span className="dashboard-page__day-count">{item.applications}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </>
    );
  }

  function renderJobs() {
    if (jobsState.loading && !jobsState.data) return <Loader label="Loading your jobs..." />;
    if (jobsState.errors.form) {
      return <Alert type="error" message={jobsState.errors.form} onRetry={jobsState.reload} />;
    }
    if (jobs.length === 0) {
      return (
        <div className="dashboard-page__empty">
          <p>You have not posted any jobs yet.</p>
          <Button to="/dashboard/jobs/new">Post your first job</Button>
        </div>
      );
    }

    return (
      <div
        className="dashboard-page__table-scroll"
        role="region"
        aria-label="Your vacancies"
        tabIndex={0}
      >
        <table className="dashboard-page__table">
          <caption className="visually-hidden">
            Your vacancies, their status and available actions
          </caption>
          <thead>
            <tr>
              {["Job", "Status", "Applications", "Actions"].map((label) => (
                <th className="dashboard-page__th" scope="col" key={label}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {jobs.map((job) => (
              <tr className="dashboard-page__row" key={job.id}>
                <td className="dashboard-page__td">
                  <Link className="dashboard-page__job-title" to={`/dashboard/jobs/${job.id}/edit`}>
                    {job.title}
                  </Link>
                  <p className="dashboard-page__meta">
                    <Link className="dashboard-page__company-link" to={`/companies/${job.company_id}`}>
                      {job.company}
                    </Link>{" "}
                    · {job.location}
                  </p>
                  <p className="dashboard-page__meta">
                    {EMPLOYMENT_TYPES.find((type) => type.value === job.employment_type)?.label ??
                      job.employment_type}{" "}
                    · {money.format(job.salary_min)} – {money.format(job.salary_max)} / month ·
                    posted {job.created_at}
                  </p>
                </td>
                <td className="dashboard-page__td">
                  <span
                    className={`dashboard-page__status${job.is_active ? " dashboard-page__status--active" : ""}`}
                  >
                    {job.is_blocked ? "Hidden by admin" : job.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="dashboard-page__td">
                  {job.applications_count > 0 ? (
                    <Link
                      className="dashboard-page__link"
                      to={`/dashboard/applications?job_id=${job.id}`}
                    >
                      {job.applications_count} total
                    </Link>
                  ) : (
                    "0"
                  )}
                  {job.pending_count > 0 && (
                    <p className="dashboard-page__meta">{job.pending_count} pending</p>
                  )}
                  {job.last_application_at && (
                    <p className="dashboard-page__meta">last {job.last_application_at}</p>
                  )}
                  <p className="dashboard-page__meta">
                    {job.views_count} views
                    {job.views_count > 0 &&
                      ` · ${Math.round((job.applications_count / job.views_count) * 100)}% applied`}
                  </p>
                </td>
                <td className="dashboard-page__td">
                  <div className="dashboard-page__actions">
                    <Button to={`/dashboard/jobs/${job.id}/edit`} variant="outline">
                      Edit
                    </Button>
                    <Button variant="danger" onClick={() => setDeleteId(job.id)}>
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <main className="dashboard-page">
      <div className="container dashboard-page__layout">
        <DashboardSidebar />
        <section className="dashboard-page__content" aria-labelledby="dashboard-title">
          <header className="dashboard-page__heading">
            <div>
              <h1 className="dashboard-page__title" id="dashboard-title">
                Hello, {user?.first_name || "Employer"}
              </h1>
              <p className="dashboard-page__subtitle">
                Here is what is happening with your jobs and applications.
              </p>
            </div>
            <Button to="/dashboard/jobs/new">Post a Job</Button>
          </header>

          {renderStats()}

          {notice && (
            <div className="dashboard-page__notice">
              <Alert type={notice.type} message={notice.message} />
            </div>
          )}

          <section className="dashboard-page__panel" aria-labelledby="my-jobs-title">
            <div className="dashboard-page__panel-heading">
              <h2 className="dashboard-page__section-title" id="my-jobs-title">
                My jobs <span className="dashboard-page__count">({jobs.length})</span>
              </h2>
              <Link className="dashboard-page__link" to="/dashboard/applications">
                View applications
              </Link>
            </div>
            {renderJobs()}
          </section>

          <Modal
            isOpen={Boolean(selectedJob)}
            title="Delete vacancy?"
            onClose={() => !deleting && setDeleteId(null)}
          >
            <p className="dashboard-page__modal-copy">
              Delete “{selectedJob?.title}”? All {selectedJob?.applications_count ?? 0} applications
              for it will be deleted too. This action cannot be undone.
            </p>
            <div className="dashboard-page__actions">
              <Button variant="outline" disabled={deleting} onClick={() => setDeleteId(null)}>
                Cancel
              </Button>
              <Button variant="danger" disabled={deleting} onClick={confirmDelete}>
                {deleting ? "Deleting..." : "Delete vacancy"}
              </Button>
            </div>
          </Modal>
        </section>
      </div>
    </main>
  );
}

export default DashboardPage;
