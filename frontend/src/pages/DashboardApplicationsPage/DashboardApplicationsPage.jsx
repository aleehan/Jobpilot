import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useFetch } from "../../hooks/useFetch.js";
import {
  getEmployerApplications,
  getMyJobs,
  updateApplicationStatus,
} from "../../api/dashboard.js";
import DashboardSidebar from "../../components/DashboardSidebar/DashboardSidebar.jsx";
import Input from "../../components/Input/Input.jsx";
import Button from "../../components/Button/Button.jsx";
import Loader from "../../components/Loader/Loader.jsx";
import Alert from "../../components/Alert/Alert.jsx";
import StatusBadge from "../../components/StatusBadge/StatusBadge.jsx";
import { APPLICATION_STATUSES } from "../../utils/constants.js";
import ApplicationMessage from "./ApplicationMessage.jsx";
import "./DashboardApplicationsPage.css";

function statusLabel(value) {
  return APPLICATION_STATUSES.find((item) => item.value === value)?.label ?? value;
}

function DashboardApplicationsPage() {
  // Фильтры живут в адресе: /dashboard/applications?job_id=1&status=pending
  const [searchParams, setSearchParams] = useSearchParams();
  const jobId = searchParams.get("job_id") ?? "";
  const status = searchParams.get("status") ?? "";

  const jobsState = useFetch(() => getMyJobs(), []);
  const applicationsState = useFetch(
    () => getEmployerApplications({ job_id: jobId, status }),
    [searchParams.toString()],
  );

  // Отклики, которые уже обновили на сервере: строка меняется на месте, список не перезагружается
  const [updated, setUpdated] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [notice, setNotice] = useState(null);

  const jobs = jobsState.data ?? [];
  const applications = (applicationsState.data ?? []).map((item) => updated[item.id] ?? item);

  function updateFilter(name, value) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(name, value);
    else next.delete(name);
    setSearchParams(next);
  }

  async function changeStatus(application, nextStatus) {
    if (nextStatus === application.status) return;
    setSavingId(application.id);
    setNotice(null);
    const result = await updateApplicationStatus(application.id, nextStatus);
    setSavingId(null);

    if (!result.ok) {
      setNotice({
        type: "error",
        message: result.errors.status || result.errors.form || "Could not change the status",
      });
      return;
    }
    setUpdated((current) => ({ ...current, [result.data.id]: result.data }));
    setNotice({
      type: "success",
      message: `${result.data.full_name}: status changed to ${statusLabel(result.data.status)}.`,
    });
  }

  function renderList() {
    if (applicationsState.loading && !applicationsState.data) {
      return <Loader label="Loading applications..." />;
    }
    if (applicationsState.errors.form || applicationsState.errors.status) {
      return (
        <Alert
          type="error"
          message={applicationsState.errors.form || applicationsState.errors.status}
          onRetry={applicationsState.reload}
        />
      );
    }
    if (applications.length === 0) {
      return (
        <div className="dashboard-applications-page__empty">
          <p>
            {jobId || status
              ? "No applications match the selected filters."
              : "No applications yet. Candidates will appear here after they apply."}
          </p>
          <Button to="/dashboard" variant="outline">
            Back to dashboard
          </Button>
        </div>
      );
    }

    return (
      <ul className="dashboard-applications-page__list">
        {applications.map((application) => (
          <li className="dashboard-applications-page__item" key={application.id}>
            <article
              className="dashboard-applications-page__card"
              aria-labelledby={`candidate-${application.id}`}
            >
              <header className="dashboard-applications-page__card-header">
                <div className="dashboard-applications-page__identity">
                  <h2
                    className="dashboard-applications-page__name"
                    id={`candidate-${application.id}`}
                  >
                    {application.full_name}
                  </h2>
                  <p className="dashboard-applications-page__job">
                    {application.job_title} · {application.company}
                  </p>
                </div>
                <StatusBadge status={application.status} />
              </header>
              <dl className="dashboard-applications-page__details">
                {[
                  ["Email", application.email],
                  ["Phone", application.phone || "Not provided"],
                  ["Applied", application.created_at],
                  ["Resume file", application.resume_name || "Not provided"],
                ].map(([label, value]) => (
                  <div className="dashboard-applications-page__detail" key={label}>
                    <dt className="dashboard-applications-page__detail-label">{label}</dt>
                    <dd className="dashboard-applications-page__detail-value">{value}</dd>
                  </div>
                ))}
              </dl>
              <h3 className="dashboard-applications-page__letter-title">Cover letter</h3>
              {/* React выводит текст как текст: <script> из письма не выполнится */}
              <p className="dashboard-applications-page__letter">
                {application.cover_letter || "No cover letter provided."}
              </p>

              <div className="dashboard-applications-page__card-actions">
                <div className="dashboard-applications-page__status-control input">
                  <label className="input__label" htmlFor={`status-${application.id}`}>
                    Status
                  </label>
                  <select
                    id={`status-${application.id}`}
                    className="input__field"
                    value={application.status}
                    disabled={savingId === application.id}
                    onChange={(event) => changeStatus(application, event.target.value)}
                  >
                    {APPLICATION_STATUSES.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                {/* Файл отдаёт PHP после проверки прав, поэтому обычная ссылка, а не fetch */}
                <a className="dashboard-applications-page__download" href={application.resume_url}>
                  Download CV
                </a>
                {savingId === application.id && (
                  <span className="dashboard-applications-page__saving" role="status">
                    Saving...
                  </span>
                )}
              </div>

              <ApplicationMessage
                application={application}
                onSaved={(data) => setUpdated((current) => ({ ...current, [data.id]: data }))}
              />

              {application.history.length > 0 && (
                <details className="dashboard-applications-page__history">
                  <summary>Status history ({application.history.length})</summary>
                  <ol className="dashboard-applications-page__history-list">
                    {application.history.map((item, index) => (
                      <li key={index}>
                        <time>{item.changed_at}</time> —{" "}
                        {item.old_status
                          ? `${statusLabel(item.old_status)} → ${statusLabel(item.new_status)}`
                          : `Applied (${statusLabel(item.new_status)})`}{" "}
                        by {item.changed_by}
                      </li>
                    ))}
                  </ol>
                </details>
              )}
            </article>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <main className="dashboard-applications-page">
      <div className="container dashboard-applications-page__layout">
        <DashboardSidebar />
        <section
          className="dashboard-applications-page__content"
          aria-labelledby="applications-title"
        >
          <h1 className="dashboard-applications-page__title" id="applications-title">
            Applications
          </h1>
          <p className="dashboard-applications-page__subtitle">
            Review candidates and keep them informed about their application.
          </p>
          <div className="dashboard-applications-page__toolbar">
            <Input
              label="Filter by job"
              name="job_id"
              type="select"
              value={jobId}
              onChange={(event) => updateFilter("job_id", event.target.value)}
              options={[
                { value: "", label: "All my jobs" },
                ...jobs.map((job) => ({ value: String(job.id), label: job.title })),
              ]}
            />
            <Input
              label="Filter by status"
              name="status"
              type="select"
              value={status}
              onChange={(event) => updateFilter("status", event.target.value)}
              options={[{ value: "", label: "All statuses" }, ...APPLICATION_STATUSES]}
            />
            <p className="dashboard-applications-page__result-count">
              {applicationsState.loading
                ? "Loading..."
                : `${applications.length} application${applications.length === 1 ? "" : "s"}`}
            </p>
          </div>
          {notice && (
            <div className="dashboard-applications-page__notice">
              <Alert type={notice.type} message={notice.message} />
            </div>
          )}
          {renderList()}
        </section>
      </div>
    </main>
  );
}

export default DashboardApplicationsPage;
