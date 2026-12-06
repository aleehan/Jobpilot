import { useState } from "react";
import { getMyApplications, withdrawApplication } from "../../api/applications.js";
import Alert from "../../components/Alert/Alert.jsx";
import Button from "../../components/Button/Button.jsx";
import CandidateSidebar from "../../components/CandidateSidebar/CandidateSidebar.jsx";
import Loader from "../../components/Loader/Loader.jsx";
import Modal from "../../components/Modal/Modal.jsx";
import StatusBadge from "../../components/StatusBadge/StatusBadge.jsx";
import { useFetch } from "../../hooks/useFetch.js";
import { EMPLOYMENT_TYPES } from "../../utils/constants.js";
import "./MyApplicationsPage.css";

const ICONS = {
  pin: "M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z M12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  dollar:
    "M12 3v18 M16 7.5c0-1.4-1.8-2.5-4-2.5s-4 1.1-4 2.5 1.8 2.5 4 2.5 4 1.1 4 2.5-1.8 2.5-4 2.5-4-1.1-4-2.5",
};

function Icon({ name, size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

function MyApplicationsPage() {
  // Отклики приходят с сервера уже отсортированными: новые сверху (Q5)
  const { data, loading, errors, reload } = useFetch(() => getMyApplications(), []);

  // Отзыв отклика: какой отклик подтверждаем, идёт ли запрос, результат
  const [withdrawing, setWithdrawing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ type: "", message: "" });

  async function confirmWithdraw() {
    setBusy(true);
    const result = await withdrawApplication(withdrawing.id);
    setBusy(false);
    const title = withdrawing.job_title;
    setWithdrawing(null);
    if (!result.ok) {
      setNotice({ type: "error", message: result.errors.form || "Could not withdraw the application" });
      reload(); // статус мог измениться: работодатель уже рассмотрел отклик
      return;
    }
    setNotice({ type: "success", message: `Your application for "${title}" was withdrawn.` });
    reload();
  }

  // Данные вакансии лежат прямо в отклике. Неактивную вакансию открыть нельзя (404), поэтому job = null
  const rows = (data ?? []).map((application) => ({
    application,
    job: application.job_is_active
      ? {
          id: application.job_id,
          title: application.job_title,
          company: application.company,
          location: application.location,
          employment_type: application.employment_type,
          salary_min: application.salary_min,
          salary_max: application.salary_max,
        }
      : null,
  }));

  return (
    <main className="my-applications">
      <div className="my-applications__container">
        <CandidateSidebar />

        <section className="my-applications__content">
          <h1 className="my-applications__title">
            Applied Jobs <span className="my-applications__count">({rows.length})</span>
          </h1>

          {notice.message && (
            <div className="my-applications__notice">
              <Alert type={notice.type} message={notice.message} />
            </div>
          )}

          {loading && !data ? (
            <Loader label="Loading applications..." />
          ) : errors.form ? (
            <Alert type="error" message={errors.form} onRetry={reload} />
          ) : rows.length === 0 ? (
            <div className="my-applications__empty">
              <p className="my-applications__empty-text">
                You haven&apos;t applied to any jobs yet.
              </p>
              <Button to="/jobs">Browse jobs</Button>
            </div>
          ) : (
            <div className="my-applications__table">
              <div className="my-applications__head">
                <span>Jobs</span>
                <span>Date Applied</span>
                <span>Status</span>
                <span>Action</span>
              </div>

              <ul className="my-applications__list">
                {rows.map(({ application, job }) => {
                  const typeItem = job
                    ? EMPLOYMENT_TYPES.find((item) => item.value === job.employment_type)
                    : null;

                  return (
                    <li key={application.id} className="my-applications__row">
                      <div className="my-applications__job">
                        <div className="my-applications__logo">
                          {application.company.charAt(0).toUpperCase()}
                        </div>
                        {job ? (
                          <div className="my-applications__job-info">
                            <p className="my-applications__job-title">
                              {job.title}
                              <span className="my-applications__type">
                                {typeItem ? typeItem.label : job.employment_type}
                              </span>
                            </p>
                            <p className="my-applications__job-meta">
                              <span className="my-applications__meta-item">
                                <Icon name="pin" size={16} />
                                {job.location}
                              </span>
                              <span className="my-applications__meta-item">
                                <Icon name="dollar" size={16} />$
                                {job.salary_min.toLocaleString("en-US")} - $
                                {job.salary_max.toLocaleString("en-US")}/month
                              </span>
                            </p>
                          </div>
                        ) : (
                          <div className="my-applications__job-info">
                            <p className="my-applications__job-title">{application.job_title}</p>
                            <p className="my-applications__job-meta">
                              This job is no longer available
                            </p>
                          </div>
                        )}
                      </div>

                      <p className="my-applications__cell">
                        <span className="my-applications__label">Date applied: </span>
                        {formatDate(application.created_at)}
                      </p>

                      <div className="my-applications__cell">
                        <StatusBadge status={application.status} />
                      </div>

                      <div className="my-applications__cell my-applications__actions">
                        {job && (
                          <Button to={"/jobs/" + job.id} variant="outline">
                            View Details
                          </Button>
                        )}
                        {application.status === "pending" && (
                          <button
                            type="button"
                            className="my-applications__withdraw"
                            onClick={() => setWithdrawing(application)}
                          >
                            Withdraw
                          </button>
                        )}
                      </div>

                      {application.employer_comment && (
                        <div className="my-applications__message">
                          <p className="my-applications__message-title">Message from the employer</p>
                          <p className="my-applications__message-text">
                            {application.employer_comment}
                          </p>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      </div>

      <Modal
        isOpen={withdrawing !== null}
        title="Withdraw application?"
        onClose={() => !busy && setWithdrawing(null)}
      >
        <p className="my-applications__modal-text">
          Your application for &quot;{withdrawing?.job_title}&quot; and the attached resume will be
          deleted. You can apply again later.
        </p>
        <div className="my-applications__modal-actions">
          <Button variant="outline" disabled={busy} onClick={() => setWithdrawing(null)}>
            Cancel
          </Button>
          <Button variant="danger" disabled={busy} onClick={confirmWithdraw}>
            {busy ? "Withdrawing..." : "Withdraw"}
          </Button>
        </div>
      </Modal>
    </main>
  );
}

export default MyApplicationsPage;
