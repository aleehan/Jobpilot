import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getAdminJobs, setJobBlocked } from "../../api/adminJobs.js";
import AdminSidebar from "../../components/AdminSidebar/AdminSidebar.jsx";
import Alert from "../../components/Alert/Alert.jsx";
import Button from "../../components/Button/Button.jsx";
import Loader from "../../components/Loader/Loader.jsx";
import Modal from "../../components/Modal/Modal.jsx";
import { useFetch } from "../../hooks/useFetch.js";
import "../AdminUsersPage/AdminUsersPage.css";
import "./AdminJobsPage.css";

const STATUS_OPTIONS = [
  { value: "", label: "All jobs" },
  { value: "active", label: "Published" },
  { value: "inactive", label: "Closed by employer" },
  { value: "blocked", label: "Hidden by admin" },
];

function jobStatus(job) {
  if (job.is_blocked) return { key: "blocked", label: "Hidden" };
  if (job.is_active) return { key: "active", label: "Published" };
  return { key: "inactive", label: "Closed" };
}

/** Модерация: администратор скрывает вакансии со спамом или нарушениями */
function AdminJobsPage() {
  // Фильтры живут в адресе: /admin/jobs?q=steppe&status=blocked&page=2
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get("q") ?? "";
  const status = searchParams.get("status") ?? "";
  const page = Number(searchParams.get("page")) || 1;

  const [searchValue, setSearchValue] = useState(q);
  const [selectedJob, setSelectedJob] = useState(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState({ type: "", message: "" });

  const { data, loading, errors, reload } = useFetch(
    () => getAdminJobs({ q, status, page }),
    [searchParams.toString()],
  );

  /** Любой новый фильтр возвращает на первую страницу */
  function updateParams(changes) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(changes)) {
      if (value === "" || value === 1) next.delete(key);
      else next.set(key, value);
    }
    if (!("page" in changes)) next.delete("page");
    setSearchParams(next);
  }

  async function handleConfirm() {
    setSaving(true);
    const result = await setJobBlocked(selectedJob.id, !selectedJob.is_blocked);
    setSaving(false);
    const title = selectedJob.title;
    setSelectedJob(null);

    if (!result.ok) {
      setNotice({ type: "error", message: result.errors.form || "Could not update the job" });
      return;
    }
    setNotice({
      type: "success",
      message: result.data.is_blocked
        ? `"${title}" is hidden from the catalog. The employer was notified.`
        : `"${title}" is published again. The employer was notified.`,
    });
    reload();
  }

  function renderTable() {
    if (loading && !data) return <Loader label="Loading jobs..." />;
    if (errors.form) return <Alert type="error" message={errors.form} onRetry={reload} />;
    if (!data || data.items.length === 0) {
      return <p className="admin-users-page__empty">No jobs match the selected filters.</p>;
    }

    return (
      <>
        <div className="admin-users-page__table-wrap">
          <table className="admin-users-page__table admin-jobs-page__table">
            <thead>
              <tr>
                <th scope="col">Job</th>
                <th scope="col">Employer</th>
                <th scope="col">Posted</th>
                <th scope="col">Views</th>
                <th scope="col">Applications</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((job) => {
                const state = jobStatus(job);
                return (
                  <tr key={job.id}>
                    <td>
                      {job.is_active ? (
                        <Link className="admin-jobs-page__title" to={"/jobs/" + job.id}>
                          {job.title}
                        </Link>
                      ) : (
                        <span className="admin-jobs-page__title">{job.title}</span>
                      )}
                      <span className="admin-users-page__email">
                        {job.company} · {job.location}
                      </span>
                    </td>
                    <td>
                      <span className="admin-users-page__name">{job.employer_name}</span>
                      <span className="admin-users-page__email">{job.employer_email}</span>
                    </td>
                    <td>{job.created_at}</td>
                    <td>{job.views_count}</td>
                    <td>{job.applications_count}</td>
                    <td>
                      <span className={`admin-jobs-page__status admin-jobs-page__status--${state.key}`}>
                        {state.label}
                      </span>
                    </td>
                    <td className="admin-users-page__actions">
                      <button
                        type="button"
                        className={
                          "admin-users-page__action admin-users-page__action--" +
                          (job.is_blocked ? "unblock" : "block")
                        }
                        onClick={() => setSelectedJob(job)}
                      >
                        {job.is_blocked ? "Restore" : "Hide"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {data.pages > 1 && (
          <nav className="admin-users-page__pagination" aria-label="Jobs pages">
            <button
              type="button"
              className="admin-users-page__page-button"
              disabled={page <= 1}
              onClick={() => updateParams({ page: page - 1 })}
            >
              Previous
            </button>
            <span className="admin-users-page__page-info">
              Page {data.page} of {data.pages}
            </span>
            <button
              type="button"
              className="admin-users-page__page-button"
              disabled={page >= data.pages}
              onClick={() => updateParams({ page: page + 1 })}
            >
              Next
            </button>
          </nav>
        )}
      </>
    );
  }

  return (
    <main className="admin-users-page">
      <div className="container admin-layout">
        <AdminSidebar />
        <div className="admin-layout__content">
          <div className="admin-users-page__heading">
            <div>
              <h1 className="admin-users-page__title">Jobs</h1>
              <p className="admin-users-page__subtitle">
                {data ? `${data.total} jobs found` : "Hide spam or rule-breaking vacancies"}
              </p>
            </div>
          </div>

          <form
            className="admin-users-page__filters admin-jobs-page__filters"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              updateParams({ q: searchValue.trim() });
            }}
          >
            <label className="admin-users-page__field">
              <span className="visually-hidden">Search by title, company or employer email</span>
              <input
                type="search"
                className="admin-users-page__input"
                placeholder="Title, company or employer email"
                value={searchValue}
                onChange={(event) => setSearchValue(event.target.value)}
              />
            </label>
            <label className="admin-users-page__field">
              <span className="visually-hidden">Status</span>
              <select
                className="admin-users-page__input"
                value={status}
                onChange={(event) => updateParams({ status: event.target.value })}
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit">Search</Button>
            <Button
              variant="outline"
              onClick={() => {
                setSearchValue("");
                setSearchParams(new URLSearchParams());
              }}
            >
              Reset
            </Button>
          </form>

          {notice.message && (
            <div className="admin-users-page__notice">
              <Alert type={notice.type} message={notice.message} />
            </div>
          )}

          {renderTable()}
        </div>
      </div>

      <Modal
        isOpen={selectedJob !== null}
        title={selectedJob?.is_blocked ? "Restore job?" : "Hide job?"}
        onClose={() => !saving && setSelectedJob(null)}
      >
        {selectedJob && (
          <>
            <p className="admin-users-page__modal-text">
              {selectedJob.is_blocked
                ? `"${selectedJob.title}" will be published in the catalog again.`
                : `"${selectedJob.title}" will disappear from the catalog, and the employer will not be able to publish it again.`}{" "}
              The employer will get a notification.
            </p>
            <div className="admin-users-page__modal-actions">
              <Button variant="outline" disabled={saving} onClick={() => setSelectedJob(null)}>
                Cancel
              </Button>
              <Button
                variant={selectedJob.is_blocked ? "primary" : "danger"}
                disabled={saving}
                onClick={handleConfirm}
              >
                {saving ? "Saving..." : selectedJob.is_blocked ? "Restore" : "Hide"}
              </Button>
            </div>
          </>
        )}
      </Modal>
    </main>
  );
}

export default AdminJobsPage;
