import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getCategories } from "../../api/categories.js";
import { getJob } from "../../api/jobs.js";
import Alert from "../../components/Alert/Alert.jsx";
import Button from "../../components/Button/Button.jsx";
import JobCard from "../../components/JobCard/JobCard.jsx";
import Loader from "../../components/Loader/Loader.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useFetch } from "../../hooks/useFetch.js";
import { EMPLOYMENT_TYPES } from "../../utils/constants.js";
import ApplyModal from "../../components/ApplyModal/ApplyModal.jsx";
import MatchBadge from "../../components/MatchBadge/MatchBadge.jsx";
import NotFoundPage from "../NotFoundPage/NotFoundPage.jsx";
import "./JobDetailsPage.css";

// Макет показывает эти пункты у каждой вакансии, в данных их нет, поэтому список статичный
const BENEFITS = [
  "401k Salary",
  "Async",
  "Learning budget",
  "Vision insurance",
  "4-day workweek",
  "Profit Sharing",
  "Free gym membership",
  "Equity Compensation",
  "No politics at work",
];

const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

// Тексты ошибок jobs.php, которые означают «такой вакансии нет» (404 и неверный id)
const NOT_FOUND_ERRORS = ["Job not found", "Invalid id"];

function JobDetailsPage() {
  const { id } = useParams();
  const { user, isAuthenticated } = useAuth();
  const [isCopied, setIsCopied] = useState(false);
  const [isApplyOpen, setIsApplyOpen] = useState(false);

  // Вакансия, has_applied и related приходят с сервера одним запросом.
  // Зависит от user.id: после входа или выхода has_applied нужно получить заново.
  const { data, loading, errors, reload } = useFetch(() => getJob(id), [id, user?.id]);
  const { data: categories } = useFetch(() => getCategories(), []);

  // При переходе на другую вакансию в data ещё лежит предыдущая: её показывать нельзя
  const job = data && String(data.id) === String(id) ? data : null;

  if (loading && !job) {
    return <Loader label="Loading job..." />;
  }
  if (NOT_FOUND_ERRORS.includes(errors.form)) {
    return <NotFoundPage />;
  }
  if (!job) {
    // Сервер недоступен или другая ошибка: сообщение и кнопка «Try again»
    return (
      <main className="job-details">
        <div className="job-details__container" style={{ paddingBlock: "48px" }}>
          <Alert type="error" message={errors.form || "Could not load the job"} onRetry={reload} />
        </div>
      </main>
    );
  }

  const typeItem = EMPLOYMENT_TYPES.find((item) => item.value === job.employment_type);
  const categoryItem = (categories ?? []).find((item) => item.value === job.category);
  const typeLabel = typeItem ? typeItem.label : job.employment_type;
  const categoryLabel = categoryItem ? categoryItem.label : job.category;
  const salaryMin = job.salary_min.toLocaleString("en-US");
  const salaryMax = job.salary_max.toLocaleString("en-US");

  const handleApply = () => {
    setIsApplyOpen(true);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch {
      setIsCopied(false);
    }
  };

  const renderApplyButton = () => {
    // Откликаться могут только соискатели; сервер проверяет это ещё раз
    if (user && user.role !== "candidate") {
      return null;
    }
    if (!isAuthenticated) {
      return (
        <Button to="/login" size="lg">
          Apply Now →
        </Button>
      );
    }
    if (job.has_applied) {
      return (
        <Button size="lg" disabled>
          Already applied
        </Button>
      );
    }
    return (
      <Button size="lg" onClick={handleApply}>
        Apply Now →
      </Button>
    );
  };

  // Насколько вакансия подходит соискателю: процент и совпавшие навыки из профиля
  const renderMatch = () => {
    if (job.match_percent === undefined) {
      return (
        <div className="job-details__card job-details__match">
          <h3 className="job-details__card-title">How well do you match?</h3>
          <p className="job-details__match-text">
            Add your skills and desired category in <Link to="/profile">Settings</Link> to see
            how well this job matches you.
          </p>
        </div>
      );
    }
    return (
      <div className="job-details__card job-details__match">
        <h3 className="job-details__card-title">
          Your match <MatchBadge percent={job.match_percent} size="md" showZero />
        </h3>
        {job.matched_skills.length > 0 ? (
          <>
            <p className="job-details__match-text">Your skills that this job needs:</p>
            <ul className="job-details__match-skills">
              {job.matched_skills.map((skill) => (
                <li key={skill}>{skill}</li>
              ))}
            </ul>
          </>
        ) : (
          <p className="job-details__match-text">
            None of the skills in your profile are mentioned in this job.
          </p>
        )}
      </div>
    );
  };

  return (
    <main className="job-details">
      <section className="job-details__top">
        <div className="job-details__container job-details__top-inner">
          <h1 className="job-details__page-title">Job Details</h1>
          <nav className="job-details__breadcrumbs" aria-label="Breadcrumb">
            <Link className="job-details__crumb" to="/">
              Home
            </Link>
            <span className="job-details__separator">/</span>
            <Link className="job-details__crumb" to="/jobs">
              Find Job
            </Link>
            <span className="job-details__separator">/</span>
            <span className="job-details__crumb job-details__crumb--current">Job Details</span>
          </nav>
        </div>
      </section>

      <section className="job-details__content">
        <div className="job-details__container">
          <div className="job-details__head">
            <div className="job-details__company">
              <div className="job-details__logo">{job.company.charAt(0).toUpperCase()}</div>
              <div>
                <h2 className="job-details__title">{job.title}</h2>
                <p className="job-details__at">
                  at {job.company}
                  <span className="job-details__badge job-details__badge--type">
                    {typeLabel.replace(" ", "-")}
                  </span>
                </p>
              </div>
            </div>

            <div className="job-details__actions">
              <button className="job-details__bookmark" type="button" aria-label="Save job">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6 3h12v18l-6-4-6 4z" />
                </svg>
              </button>
              {renderApplyButton()}
            </div>
          </div>

          <div className="job-details__layout">
            <div className="job-details__main">
              <h3 className="job-details__heading">Job Description</h3>
              <p className="job-details__text">{job.description}</p>

              <h3 className="job-details__heading">Requirements</h3>
              <ul className="job-details__list">
                {job.requirements.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <aside className="job-details__aside">
              {user?.role === "candidate" && renderMatch()}

              <div className="job-details__card job-details__card--split">
                <div className="job-details__stat">
                  <p className="job-details__stat-label">Salary (USD)</p>
                  <p className="job-details__stat-value job-details__stat-value--primary">
                    ${salaryMin} - ${salaryMax}
                  </p>
                  <p className="job-details__stat-note">Monthly salary</p>
                </div>
                <div className="job-details__stat">
                  <p className="job-details__stat-label">Job Location</p>
                  <p className="job-details__stat-value">{job.location}</p>
                </div>
              </div>

              <div className="job-details__card">
                <h3 className="job-details__card-title">Job Benefits</h3>
                <ul className="job-details__benefits">
                  {BENEFITS.map((item) => (
                    <li key={item} className="job-details__benefit">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="job-details__card">
                <h3 className="job-details__card-title">Job Overview</h3>
                <dl className="job-details__overview">
                  <div>
                    <dt>Job Posted</dt>
                    <dd>{formatDate(job.created_at)}</dd>
                  </div>
                  <div>
                    <dt>Job Type</dt>
                    <dd>{typeLabel}</dd>
                  </div>
                  <div>
                    <dt>Category</dt>
                    <dd>{categoryLabel}</dd>
                  </div>
                </dl>

                <p className="job-details__share-label">Share this job:</p>
                <button className="job-details__copy" type="button" onClick={handleCopyLink}>
                  {isCopied ? "Link copied!" : "Copy Links"}
                </button>
              </div>
            </aside>
          </div>

          <section className="job-details__related">
            <h3 className="job-details__related-title">Related Jobs</h3>
            <div className="job-details__related-grid">
              {job.related.map((item) => (
                <JobCard key={item.id} job={item} />
              ))}
            </div>
          </section>
        </div>
      </section>
      {isApplyOpen && <ApplyModal job={job} onClose={() => setIsApplyOpen(false)} />}
    </main>
  );
}

export default JobDetailsPage;
