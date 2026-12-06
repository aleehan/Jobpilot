import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { useFetch } from "../../hooks/useFetch.js";
import { getAdminUsers, setUserActive } from "../../api/adminUsers.js";
import Button from "../../components/Button/Button.jsx";
import Modal from "../../components/Modal/Modal.jsx";
import Loader from "../../components/Loader/Loader.jsx";
import Alert from "../../components/Alert/Alert.jsx";
import AdminSidebar from "../../components/AdminSidebar/AdminSidebar.jsx";
import "./AdminUsersPage.css";

const ROLE_OPTIONS = [
  { value: "", label: "All roles" },
  { value: "candidate", label: "Candidate" },
  { value: "employer", label: "Employer" },
  { value: "admin", label: "Admin" },
];

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "blocked", label: "Blocked" },
];

function AdminUsersPage() {
  const { user: currentUser } = useAuth();

  // Фильтры живут в адресе (/admin/users?q=dana&role=candidate&page=2):
  // их можно обновить F5 или отправить ссылкой
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get("q") ?? "";
  const role = searchParams.get("role") ?? "";
  const status = searchParams.get("status") ?? "";
  const page = Number(searchParams.get("page")) || 1;

  const [searchValue, setSearchValue] = useState(q);
  const [selectedUser, setSelectedUser] = useState(null); // кого блокируем / разблокируем
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState({ type: "", message: "" });

  const { data, loading, errors, reload } = useFetch(
    () => getAdminUsers({ q, role, status, page }),
    [searchParams.toString()],
  );

  /** Меняет параметры в адресе; любой новый фильтр возвращает на первую страницу */
  function updateParams(changes) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(changes)) {
      if (value === "" || value === 1) next.delete(key);
      else next.set(key, value);
    }
    if (!("page" in changes)) next.delete("page");
    setSearchParams(next);
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    updateParams({ q: searchValue.trim() });
  }

  function handleReset() {
    setSearchValue("");
    setSearchParams(new URLSearchParams());
  }

  async function handleConfirm() {
    if (!selectedUser) return;

    setSaving(true);
    const result = await setUserActive(selectedUser.id, !selectedUser.is_active);
    setSaving(false);

    const name = selectedUser.first_name + " " + selectedUser.last_name;
    setSelectedUser(null);

    if (!result.ok) {
      setNotice({
        type: "error",
        message: result.errors.is_active || result.errors.form || "Could not update the user",
      });
      return;
    }

    setNotice({
      type: "success",
      message: result.data.is_active ? `${name} was unblocked.` : `${name} was blocked.`,
    });
    reload(); // список обновляется без перезагрузки страницы
  }

  function renderTable() {
    // Пока грузится первая страница — индикатор; при смене фильтра старая таблица остаётся на месте
    if (loading && !data) return <Loader label="Loading users..." />;
    if (errors.form) return <Alert type="error" message={errors.form} onRetry={reload} />;
    if (!data || data.items.length === 0) {
      return <p className="admin-users-page__empty">No users match the selected filters.</p>;
    }

    return (
      <>
        <div className="admin-users-page__table-wrap">
          <table className="admin-users-page__table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Role</th>
                <th scope="col">Registered</th>
                <th scope="col">Jobs</th>
                <th scope="col">Applications</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => {
                const isSelf = item.id === currentUser?.id;
                return (
                  <tr key={item.id}>
                    <td>
                      <span className="admin-users-page__name">
                        {item.first_name} {item.last_name}
                      </span>
                      <span className="admin-users-page__email">{item.email}</span>
                    </td>
                    <td className="admin-users-page__role">{item.role}</td>
                    <td>{item.created_at}</td>
                    <td>{item.jobs_count}</td>
                    <td>{item.applications_count}</td>
                    <td>
                      <span
                        className={
                          "admin-users-page__status admin-users-page__status--" +
                          (item.is_active ? "active" : "blocked")
                        }
                      >
                        {item.is_active ? "Active" : "Blocked"}
                      </span>
                    </td>
                    <td className="admin-users-page__actions">
                      {isSelf ? (
                        <span className="admin-users-page__self">You</span>
                      ) : (
                        <button
                          type="button"
                          className={
                            "admin-users-page__action admin-users-page__action--" +
                            (item.is_active ? "block" : "unblock")
                          }
                          onClick={() => setSelectedUser(item)}
                        >
                          {item.is_active ? "Block" : "Unblock"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {data.pages > 1 && (
          <nav className="admin-users-page__pagination" aria-label="Users pages">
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
            <h1 className="admin-users-page__title">Users</h1>
            <p className="admin-users-page__subtitle">
              {data ? `${data.total} users found` : "Manage accounts and access"}
            </p>
          </div>
        </div>

        <form className="admin-users-page__filters" role="search" onSubmit={handleSearchSubmit}>
          <label className="admin-users-page__field admin-users-page__field--search">
            <span className="visually-hidden">Search by name or email</span>
            <input
              type="search"
              className="admin-users-page__input"
              placeholder="Search by name or email"
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
            />
          </label>

          <label className="admin-users-page__field">
            <span className="visually-hidden">Role</span>
            <select
              className="admin-users-page__input"
              value={role}
              onChange={(event) => updateParams({ role: event.target.value })}
            >
              {ROLE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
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
          <Button variant="outline" onClick={handleReset}>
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
        isOpen={selectedUser !== null}
        title={selectedUser?.is_active ? "Block user?" : "Unblock user?"}
        onClose={() => !saving && setSelectedUser(null)}
      >
        {selectedUser && (
          <>
            <p className="admin-users-page__modal-text">
              {selectedUser.is_active
                ? `${selectedUser.first_name} ${selectedUser.last_name} will be signed out and will not be able to log in.`
                : `${selectedUser.first_name} ${selectedUser.last_name} will be able to log in again.`}
            </p>
            <div className="admin-users-page__modal-actions">
              <Button variant="outline" disabled={saving} onClick={() => setSelectedUser(null)}>
                Cancel
              </Button>
              <Button
                variant={selectedUser.is_active ? "danger" : "primary"}
                disabled={saving}
                onClick={handleConfirm}
              >
                {saving ? "Saving..." : selectedUser.is_active ? "Block" : "Unblock"}
              </Button>
            </div>
          </>
        )}
      </Modal>
    </main>
  );
}

export default AdminUsersPage;
