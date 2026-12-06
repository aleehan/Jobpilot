import { Link } from "react-router-dom";
import { getRecommendations } from "../../api/recommendations.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { useFetch } from "../../hooks/useFetch.js";
import JobCard from "../JobCard/JobCard.jsx";
import Loader from "../Loader/Loader.jsx";
import "./RecommendedJobs.css";

/**
 * «Recommended for you» на главной — только для соискателя.
 * Подбор по желаемой категории и навыкам профиля; без них — подсказка заполнить профиль.
 */
function RecommendedJobs() {
  const { user } = useAuth();
  // Навыки поменялись в профиле — список нужно получить заново
  const preferencesKey = (user?.desired_category ?? "") + "|" + (user?.skills ?? []).join(",");
  const { data, loading, errors } = useFetch(() => getRecommendations(3), [preferencesKey]);

  if (loading && !data) return <Loader label="Finding jobs for you..." />;
  if (errors.form || !data) return null; // рекомендации — дополнение, ошибка не мешает главной

  return (
    <section className="recommended-jobs" aria-labelledby="recommended-jobs-title">
      <div className="container">
        <div className="recommended-jobs__head">
          <div>
            <h2 id="recommended-jobs-title" className="recommended-jobs__title">
              Recommended for you
            </h2>
            <p className="recommended-jobs__subtitle">
              Based on the category and skills in your profile
            </p>
          </div>
          {data.has_preferences && data.items.length > 0 && (
            <Link className="recommended-jobs__all" to="/jobs?sort=match">
              All matching jobs →
            </Link>
          )}
        </div>

        {!data.has_preferences && (
          <div className="recommended-jobs__empty">
            <p>Tell us what you are looking for and we will put the best jobs first.</p>
            <Link className="recommended-jobs__cta" to="/profile">
              Add skills to profile
            </Link>
          </div>
        )}

        {data.has_preferences && data.items.length === 0 && (
          <div className="recommended-jobs__empty">
            <p>No new jobs match your skills yet. Try adding more skills or another category.</p>
            <Link className="recommended-jobs__cta" to="/profile">
              Edit preferences
            </Link>
          </div>
        )}

        {data.items.length > 0 && (
          <div className="recommended-jobs__grid">
            {data.items.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default RecommendedJobs;
