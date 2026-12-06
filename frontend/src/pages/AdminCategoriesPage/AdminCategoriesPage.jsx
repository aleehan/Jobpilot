import { useState } from "react";
import { useFetch } from "../../hooks/useFetch.js";
import {
  createCategory,
  deleteCategory,
  getAdminCategories,
  updateCategory,
} from "../../api/adminCategories.js";
import Button from "../../components/Button/Button.jsx";
import Input from "../../components/Input/Input.jsx";
import Modal from "../../components/Modal/Modal.jsx";
import Loader from "../../components/Loader/Loader.jsx";
import Alert from "../../components/Alert/Alert.jsx";
import AdminSidebar from "../../components/AdminSidebar/AdminSidebar.jsx";
import "./AdminCategoriesPage.css";

const EMPTY_FORM = { label: "", value: "" };

/** "Data Science" → "data-science" */
function toSlug(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Клиентская проверка; сервер проверяет то же самое ещё раз */
function validate(values) {
  const errors = {};
  if (!values.label.trim()) errors.label = "Name is required";
  if (!values.value.trim()) errors.value = "Slug is required";
  else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(values.value.trim())) {
    errors.value = "Use only lowercase letters, digits and hyphens";
  }
  return errors;
}

function AdminCategoriesPage() {
  const { data, loading, errors: loadErrors, reload } = useFetch(() => getAdminCategories(), []);

  // Форма добавления
  const [newValues, setNewValues] = useState(EMPTY_FORM);
  const [slugEdited, setSlugEdited] = useState(false); // пока slug не правили руками, он строится из названия
  const [newErrors, setNewErrors] = useState({});

  // Окно редактирования и окно удаления
  const [editing, setEditing] = useState(null);
  const [editValues, setEditValues] = useState(EMPTY_FORM);
  const [editErrors, setEditErrors] = useState({});
  const [deleting, setDeleting] = useState(null);

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState({ type: "", message: "" });

  function handleNewChange(event) {
    const { name, value } = event.target;
    if (name === "label") {
      setNewValues((prev) => ({
        label: value,
        value: slugEdited ? prev.value : toSlug(value),
      }));
    } else {
      setSlugEdited(true);
      setNewValues((prev) => ({ ...prev, value }));
    }
  }

  async function handleCreate(event) {
    event.preventDefault();
    const found = validate(newValues);
    setNewErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    const result = await createCategory({
      label: newValues.label.trim(),
      value: newValues.value.trim(),
    });
    setSaving(false);

    if (!result.ok) {
      setNewErrors(result.errors);
      return;
    }

    setNewValues(EMPTY_FORM);
    setSlugEdited(false);
    setNewErrors({});
    setNotice({ type: "success", message: `Category "${result.data.label}" was added.` });
    reload(); // таблица обновляется без перезагрузки страницы
  }

  function openEdit(category) {
    setEditing(category);
    setEditValues({ label: category.label, value: category.value });
    setEditErrors({});
  }

  function handleEditChange(event) {
    const { name, value } = event.target;
    setEditValues((prev) => ({ ...prev, [name]: value }));
  }

  async function handleEditSubmit(event) {
    event.preventDefault();
    const found = validate(editValues);
    setEditErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    const result = await updateCategory(editing.id, {
      label: editValues.label.trim(),
      value: editValues.value.trim(),
    });
    setSaving(false);

    if (!result.ok) {
      setEditErrors(result.errors);
      return;
    }

    setEditing(null);
    setNotice({ type: "success", message: `Category "${result.data.label}" was updated.` });
    reload();
  }

  async function handleDelete() {
    if (!deleting) return;

    setSaving(true);
    const result = await deleteCategory(deleting.id);
    setSaving(false);

    const name = deleting.label;
    setDeleting(null);

    if (!result.ok) {
      setNotice({ type: "error", message: result.errors.form || "Could not delete the category" });
      return;
    }

    setNotice({ type: "success", message: `Category "${name}" was deleted.` });
    reload();
  }

  function renderTable() {
    if (loading && !data) return <Loader label="Loading categories..." />;
    if (loadErrors.form) return <Alert type="error" message={loadErrors.form} onRetry={reload} />;
    if (!data || data.length === 0) {
      return <p className="admin-categories-page__empty">No categories yet. Add the first one.</p>;
    }

    return (
      <div className="admin-categories-page__table-wrap">
        <table className="admin-categories-page__table">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Slug</th>
              <th scope="col">Jobs</th>
              <th scope="col">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((category) => (
              <tr key={category.id}>
                <td className="admin-categories-page__name">{category.label}</td>
                <td className="admin-categories-page__slug">{category.value}</td>
                <td>{category.jobs_count}</td>
                <td className="admin-categories-page__actions">
                  <button
                    type="button"
                    className="admin-categories-page__action admin-categories-page__action--edit"
                    onClick={() => openEdit(category)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="admin-categories-page__action admin-categories-page__action--delete"
                    onClick={() => setDeleting(category)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <main className="admin-categories-page">
      <div className="container admin-layout">
        <AdminSidebar />
        <div className="admin-layout__content">
        <div className="admin-categories-page__heading">
          <div>
            <h1 className="admin-categories-page__title">Categories</h1>
            <p className="admin-categories-page__subtitle">
              {data ? `${data.length} categories` : "Manage job categories"}
            </p>
          </div>
        </div>

        <form className="admin-categories-page__form" onSubmit={handleCreate} noValidate>
          <Input
            label="Name"
            name="label"
            value={newValues.label}
            onChange={handleNewChange}
            placeholder="e.g. Data Science"
            error={newErrors.label}
          />
          <Input
            label="Slug"
            name="value"
            value={newValues.value}
            onChange={handleNewChange}
            placeholder="e.g. data-science"
            error={newErrors.value}
          />
          <div className="admin-categories-page__form-submit">
            <Button type="submit" disabled={saving}>
              {saving && !editing && !deleting ? "Adding..." : "Add category"}
            </Button>
          </div>
        </form>
        {newErrors.form && <Alert type="error" message={newErrors.form} />}

        {notice.message && (
          <div className="admin-categories-page__notice">
            <Alert type={notice.type} message={notice.message} />
          </div>
        )}

        {renderTable()}
        </div>
      </div>

      <Modal
        isOpen={editing !== null}
        title="Edit category"
        onClose={() => !saving && setEditing(null)}
      >
        <form onSubmit={handleEditSubmit} noValidate>
          <Input
            label="Name"
            name="label"
            value={editValues.label}
            onChange={handleEditChange}
            error={editErrors.label}
          />
          <Input
            label="Slug"
            name="value"
            value={editValues.value}
            onChange={handleEditChange}
            error={editErrors.value}
          />
          {editErrors.form && <Alert type="error" message={editErrors.form} />}
          <div className="admin-categories-page__modal-actions">
            <Button variant="outline" disabled={saving} onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={deleting !== null}
        title="Delete category?"
        onClose={() => !saving && setDeleting(null)}
      >
        {deleting && (
          <>
            <p className="admin-categories-page__modal-text">
              {deleting.jobs_count > 0
                ? `"${deleting.label}" has ${deleting.jobs_count} job(s) and cannot be deleted.`
                : `"${deleting.label}" will be removed permanently.`}
            </p>
            <div className="admin-categories-page__modal-actions">
              <Button variant="outline" disabled={saving} onClick={() => setDeleting(null)}>
                Cancel
              </Button>
              <Button variant="danger" disabled={saving} onClick={handleDelete}>
                {saving ? "Deleting..." : "Delete"}
              </Button>
            </div>
          </>
        )}
      </Modal>
    </main>
  );
}

export default AdminCategoriesPage;