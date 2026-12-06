import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { useFetch } from "../../hooks/useFetch.js";
import { createJob, getMyJob, updateJob } from "../../api/dashboard.js";
import { getCategories } from "../../api/categories.js";
import Button from "../../components/Button/Button.jsx";
import Loader from "../../components/Loader/Loader.jsx";
import Alert from "../../components/Alert/Alert.jsx";
import DashboardSidebar from "../../components/DashboardSidebar/DashboardSidebar.jsx";
import JobForm from "../../components/JobForm/JobForm.jsx";
import { validateJob } from "../../utils/jobValidation.js";
import "./JobFormPage.css";

/** Значения формы. requirements в форме — текст, по одному требованию на строку */
function formValues(job, company = "") {
  return {
    title: job?.title ?? "",
    company: job?.company ?? company,
    category: job?.category ?? "",
    employment_type: job?.employment_type ?? "",
    salary_min: job?.salary_min ?? "",
    salary_max: job?.salary_max ?? "",
    location: job?.location ?? "",
    description: job?.description ?? "",
    requirements: (job?.requirements ?? []).join("\n"),
    is_active: job?.is_active ?? true,
  };
}

/** Данные для API: строки обрезаны, зарплаты — числа, requirements — массив */
function toPayload(values) {
  return {
    title: values.title.trim(),
    company: values.company.trim(),
    category: values.category,
    employment_type: values.employment_type,
    salary_min: Number(values.salary_min),
    salary_max: Number(values.salary_max),
    location: values.location.trim(),
    description: values.description.trim(),
    requirements: values.requirements
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean),
    is_active: Boolean(values.is_active),
  };
}

/** Сама форма. Создаётся заново (key) после загрузки вакансии, поэтому начальные значения берутся один раз */
function JobEditor({ job = null, categories = [] }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [values, setValues] = useState(() => formValues(job, user?.company_name));
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  function handleChange(event) {
    const { name, value, type, checked } = event.target;
    setValues((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[name];
      delete next.form;
      if (name === "salary_min" || name === "salary_max") {
        delete next.salary_min;
        delete next.salary_max;
      }
      return next;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;

    // 1. Клиентская проверка: быстрый ответ без запроса
    const clientErrors = validateJob(values, categories);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) {
      form.elements.namedItem(Object.keys(clientErrors)[0])?.focus();
      return;
    }

    // 2. Сервер проверяет те же правила ещё раз; кнопка заблокирована на время запроса
    setSubmitting(true);
    const payload = toPayload(values);
    const result = job ? await updateJob(job.id, payload) : await createJob(payload);
    setSubmitting(false);

    if (!result.ok) {
      setErrors(result.errors);
      const firstField = Object.keys(result.errors).find((key) => key !== "form");
      if (firstField) form.elements.namedItem(firstField)?.focus();
      return;
    }

    navigate("/dashboard", {
      state: {
        notice: job ? `“${result.data.title}” was updated.` : `“${result.data.title}” was posted.`,
      },
    });
  }

  return (
    <>
      <p className="job-form-page__subtitle">
        {job
          ? "Update your vacancy details below."
          : "Tell candidates about the role. All text and salary fields are required."}
      </p>
      <JobForm
        values={values}
        errors={errors}
        categories={categories}
        submitting={submitting}
        onChange={handleChange}
        onSubmit={handleSubmit}
        submitLabel={job ? "Save Changes" : "Post Job"}
      />
    </>
  );
}

function JobFormPage() {
  const { id } = useParams();
  const isEditing = id !== undefined;

  const categoriesState = useFetch(() => getCategories(), []);
  const jobState = useFetch(
    () => (isEditing ? getMyJob(id) : Promise.resolve({ ok: true, data: null, errors: {} })),
    [id],
  );

  function renderContent() {
    if (categoriesState.loading || jobState.loading) {
      return <Loader label={isEditing ? "Loading job..." : "Loading form..."} />;
    }
    if (jobState.errors.form) {
      return (
        <div className="job-form-page__empty">
          <Alert type="error" message={jobState.errors.form} onRetry={jobState.reload} />
          <Button to="/dashboard" variant="outline">
            Back to dashboard
          </Button>
        </div>
      );
    }
    if (categoriesState.errors.form) {
      return (
        <Alert
          type="error"
          message={categoriesState.errors.form}
          onRetry={categoriesState.reload}
        />
      );
    }
    return (
      <JobEditor
        key={id ?? "new"}
        job={isEditing ? jobState.data : null}
        categories={categoriesState.data ?? []}
      />
    );
  }

  return (
    <main className="job-form-page">
      <div className="container job-form-page__layout">
        <DashboardSidebar />
        <section className="job-form-page__content" aria-labelledby="job-form-title">
          <h1 className="job-form-page__title" id="job-form-title">
            {isEditing ? "Edit Job" : "Post a Job"}
          </h1>
          {renderContent()}
        </section>
      </div>
    </main>
  );
}

export default JobFormPage;
