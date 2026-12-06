import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getCategories } from "../../api/categories.js";
import { getJobs } from "../../api/jobs.js";
import Alert from "../../components/Alert/Alert.jsx";
import JobCard from "../../components/JobCard/JobCard.jsx";
import JobFilters from "../../components/JobFilters/JobFilters.jsx";
import Loader from "../../components/Loader/Loader.jsx";
import Pagination from "../../components/Pagination/Pagination.jsx";
import SearchBar from "../../components/SearchBar/SearchBar.jsx";
import { useFetch } from "../../hooks/useFetch.js";
import { useAuth } from "../../context/AuthContext.jsx";
import "./JobsPage.css";

const MATCH_SORT = { value: "match", label: "Best match for me" };

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "salary_desc", label: "Salary: high to low" },
  { value: "salary_asc", label: "Salary: low to high" },
];

function JobsPage() {
  // Все фильтры, сортировка и страница живут в адресе (/jobs?category=design&sort=salary_desc&page=2):
  // страницу можно обновить F5 или отправить ссылкой, кнопка «Назад» работает
  const [searchParams, setSearchParams] = useSearchParams();

  // Соискатель с навыками или желаемой категорией в профиле по умолчанию видит
  // сначала самые подходящие вакансии (как рекомендации на HeadHunter)
  const { user } = useAuth();
  const hasPreferences =
    user?.role === "candidate" && (Boolean(user.desired_category) || user.skills?.length > 0);
  const defaultSort = hasPreferences ? MATCH_SORT.value : "newest";
  const sortOptions = hasPreferences ? [MATCH_SORT, ...SORT_OPTIONS] : SORT_OPTIONS;

  const q = searchParams.get("q") || "";
  const location = searchParams.get("location") || "";
  const category = searchParams.get("category") || "";
  const type = searchParams.get("type") || "";
  const salaryMin = Number(searchParams.get("salary_min")) || 0;
  const sort = searchParams.get("sort") || defaultSort;
  const page = Number(searchParams.get("page")) || 1;

  // Текст в полях, пока пользователь печатает. В адрес он попадает по кнопке «Find Job».
  const [queryInput, setQueryInput] = useState(q);
  const [locationInput, setLocationInput] = useState(location);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);

  // Вакансии грузятся заново при любом изменении адреса, страница при этом не перезагружается
  const { data, loading, errors, reload } = useFetch(
    () => getJobs({ q, location, category, type, salary_min: salaryMin, sort, page }),
    [searchParams.toString(), defaultSort],
  );
  const { data: categories } = useFetch(() => getCategories(), []);

  /** Меняет параметры в адресе; пустое значение удаляет параметр, любой новый фильтр возвращает на 1-ю страницу */
  function updateParams(changes) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(changes)) {
      const isEmpty =
        value === "" || value === 0 || value === null || (key === "sort" && value === defaultSort);
      if (isEmpty || (key === "page" && value === 1)) next.delete(key);
      else next.set(key, String(value));
    }
    if (!("page" in changes)) next.delete("page");
    setSearchParams(next);
  }

  const handleSubmit = () => {
    updateParams({ q: queryInput.trim(), location: locationInput.trim() });
  };

  const handlePopularSelect = (value) => {
    setQueryInput(value);
    updateParams({ q: value, location: locationInput.trim() });
  };

  const handleFiltersApply = (filters) => {
    updateParams({
      category: filters.category,
      type: filters.type,
      salary_min: filters.salary_min,
    });
    setIsFiltersOpen(false);
  };

  const handlePageChange = (nextPage) => {
    updateParams({ page: nextPage });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  function renderResults() {
    // Первая загрузка — индикатор; при смене фильтра старые карточки остаются на месте
    if (loading && !data) return <Loader label="Loading jobs..." />;
    if (errors.form) return <Alert type="error" message={errors.form} onRetry={reload} />;
    if (!data || data.items.length === 0) {
      return <p className="jobs-page__empty">No jobs found</p>;
    }

    return (
      <>
        <div className="jobs-page__toolbar">
          <p className="jobs-page__count">
            {data.total} {data.total === 1 ? "job" : "jobs"} found
          </p>
          <label className="jobs-page__sort">
            Sort by
            <select
              className="jobs-page__sort-select"
              value={sort}
              onChange={(event) => updateParams({ sort: event.target.value })}
            >
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div
          className={loading ? "jobs-page__grid jobs-page__grid--loading" : "jobs-page__grid"}
          aria-busy={loading}
        >
          {data.items.map((job, index) => (
            <JobCard key={job.id} job={job} featured={index < 2} />
          ))}
        </div>

        <Pagination
          page={data.page}
          pages={data.pages}
          onChange={handlePageChange}
          label="Jobs pages"
        />
      </>
    );
  }

  return (
    <main className="jobs-page">
      <section className="jobs-page__header">
        <div className="jobs-page__container jobs-page__header-inner">
          <h1 className="jobs-page__title">Find Job</h1>
          <nav className="jobs-page__breadcrumbs" aria-label="Breadcrumb">
            <Link className="jobs-page__crumb" to="/">
              Home
            </Link>
            <span className="jobs-page__separator">/</span>
            <span className="jobs-page__crumb jobs-page__crumb--current">Find job</span>
          </nav>
        </div>
      </section>

      <section className="jobs-page__content">
        <div className="jobs-page__container">
          <div className="jobs-page__search">
            <SearchBar
              query={queryInput}
              location={locationInput}
              onQueryChange={setQueryInput}
              onLocationChange={setLocationInput}
              onSubmit={handleSubmit}
              onFiltersClick={() => setIsFiltersOpen(true)}
              onPopularSelect={handlePopularSelect}
            />
          </div>

          {renderResults()}
        </div>
      </section>

      {isFiltersOpen && (
        <JobFilters
          values={{ category, type, salary_min: salaryMin }}
          categories={categories ?? []}
          onApply={handleFiltersApply}
          onClose={() => setIsFiltersOpen(false)}
        />
      )}
    </main>
  );
}

export default JobsPage;
