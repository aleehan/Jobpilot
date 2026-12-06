import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getCompany } from "../../api/companies.js";
import Alert from "../../components/Alert/Alert.jsx";
import Button from "../../components/Button/Button.jsx";
import JobCard from "../../components/JobCard/JobCard.jsx";
import Loader from "../../components/Loader/Loader.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useFetch } from "../../hooks/useFetch.js";
import NotFoundPage from "../NotFoundPage/NotFoundPage.jsx";
import CompanyEditForm from "./CompanyEditForm.jsx";
import "./CompanyPage.css";

const NOT_FOUND_ERRORS = ["Company not found", "Invalid id"];

/** Публичная страница компании: описание, контакты и открытые вакансии */
function CompanyPage() {
  const { id } = useParams();
  const { user } = useAuth();
  // can_edit зависит от того, кто вошёл, поэтому после входа/выхода грузим заново
  const { data, loading, errors, reload } = useFetch(() => getCompany(id), [id, user?.id]);
  const [isEditing, setIsEditing] = useState(false);
  // Ответ PUT: показываем сразу, без повторного запроса
  const [saved, setSaved] = useState(null);

  const loaded = data && String(data.id) === String(id) ? data : null;
  const company = saved && String(saved.id) === String(id) ? saved : loaded;

  if (loading && !company) return <Loader label="Loading company..." />;
  if (NOT_FOUND_ERRORS.includes(errors.form)) return <NotFoundPage />;
  if (!company) {
    return (
      <main className="company-page">
        <div className="company-page__container company-page__body">
          <Alert type="error" message={errors.form || "Could not load the company"} onRetry={reload} />
        </div>
      </main>
    );
  }

  const hasContacts = company.location || company.website || company.email;
  const since = new Date(company.created_at).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });

  const renderAbout = () => {
    if (isEditing) {
      return (
        <CompanyEditForm
          company={company}
          onSaved={(updated) => {
            setSaved(updated);
            setIsEditing(false);
          }}
          onCancel={() => setIsEditing(false)}
        />
      );
    }
    return (
      <>
        {company.description ? (
          <p className="company-page__text">{company.description}</p>
        ) : (
          <p className="company-page__text company-page__text--muted">
            {company.can_edit
              ? "Tell candidates about your company: press Edit company."
              : "The company has not added a description yet."}
          </p>
        )}

        {hasContacts && (
          <dl className="company-page__contacts">
            {company.location && (
              <div>
                <dt>Location</dt>
                <dd>{company.location}</dd>
              </div>
            )}
            {company.website && (
              <div>
                <dt>Website</dt>
                <dd>
                  <a href={company.website} target="_blank" rel="noopener noreferrer nofollow">
                    {company.website.replace(/^https?:\/\//, "")}
                  </a>
                </dd>
              </div>
            )}
            {company.email && (
              <div>
                <dt>Email</dt>
                <dd>
                  <a href={`mailto:${company.email}`}>{company.email}</a>
                </dd>
              </div>
            )}
          </dl>
        )}
      </>
    );
  };

  return (
    <main className="company-page">
      <section className="company-page__top">
        <div className="company-page__container company-page__top-inner">
          <h1 className="company-page__page-title">Company</h1>
          <nav className="company-page__breadcrumbs" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span>/</span>
            <Link to="/jobs">Find Job</Link>
            <span>/</span>
            <span className="company-page__crumb-current">{company.name}</span>
          </nav>
        </div>
      </section>

      <div className="company-page__container company-page__body">
        <header className="company-page__head">
          <div className="company-page__logo">{company.name.charAt(0).toUpperCase()}</div>
          <div className="company-page__head-info">
            <h2 className="company-page__name">{company.name}</h2>
            <p className="company-page__since">
              On Jobpilot since {since} · {company.jobs.length} open{" "}
              {company.jobs.length === 1 ? "job" : "jobs"}
            </p>
          </div>
          {company.can_edit && !isEditing && (
            <Button variant="outline" onClick={() => setIsEditing(true)}>
              Edit company
            </Button>
          )}
        </header>

        <section className="company-page__card">
          <h3 className="company-page__heading">About</h3>
          {renderAbout()}
        </section>

        <section className="company-page__jobs">
          <h3 className="company-page__heading">Open positions</h3>
          {company.jobs.length > 0 ? (
            <div className="company-page__grid">
              {company.jobs.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
          ) : (
            <p className="company-page__text company-page__text--muted">
              No open positions right now. <Link to="/jobs">Browse other jobs</Link>
            </p>
          )}
        </section>
      </div>
    </main>
  );
}

export default CompanyPage;
