import { useState } from "react";
import { getSavedJobs } from "../../api/savedJobs.js";
import Alert from "../../components/Alert/Alert.jsx";
import Button from "../../components/Button/Button.jsx";
import CandidateSidebar from "../../components/CandidateSidebar/CandidateSidebar.jsx";
import JobCard from "../../components/JobCard/JobCard.jsx";
import Loader from "../../components/Loader/Loader.jsx";
import { useFetch } from "../../hooks/useFetch.js";
import "./SavedJobsPage.css";

/** Избранные вакансии соискателя */
function SavedJobsPage() {
  const { data, loading, errors, reload } = useFetch(() => getSavedJobs(), []);
  // Убранные из избранного исчезают сразу, без повторного запроса
  const [removedIds, setRemovedIds] = useState([]);
  const jobs = (data ?? []).filter((job) => !removedIds.includes(job.id));

  function renderContent() {
    if (loading && !data) return <Loader label="Loading saved jobs..." />;
    if (errors.form) return <Alert type="error" message={errors.form} onRetry={reload} />;
    if (jobs.length === 0) {
      return (
        <div className="saved-jobs__empty">
          <p>
            You have no saved jobs yet. Press the bookmark on any job to keep it here for later.
          </p>
          <Button to="/jobs">Browse jobs</Button>
        </div>
      );
    }
    return (
      <div className="saved-jobs__grid">
        {jobs.map((job) => (
          <JobCard
            key={job.id}
            job={job}
            onSaveChange={(isSaved) => !isSaved && setRemovedIds([...removedIds, job.id])}
          />
        ))}
      </div>
    );
  }

  return (
    <main className="saved-jobs">
      <div className="saved-jobs__container">
        <CandidateSidebar />
        <section className="saved-jobs__content">
          <h1 className="saved-jobs__title">
            Saved Jobs <span className="saved-jobs__count">({jobs.length})</span>
          </h1>
          {renderContent()}
        </section>
      </div>
    </main>
  );
}

export default SavedJobsPage;
