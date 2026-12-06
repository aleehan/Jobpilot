import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Hero from "../../components/Hero/Hero.jsx";
import heroIllustration from "../../assets/homePage/illustration.svg";
import PopularVacancies from "../../components/PopularVacancies/PopularVacancies.jsx";
import HowItWorks from "../../components/HowItWorks/HowItWorks.jsx";
import Loader from "../../components/Loader/Loader.jsx";
import Alert from "../../components/Alert/Alert.jsx";
import { useFetch } from "../../hooks/useFetch.js";
import { getHome } from "../../api/home.js";
import RecommendedJobs from "../../components/RecommendedJobs/RecommendedJobs.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

/** Ссылка на каталог с поиском: "Digital Marketing" → "/jobs?q=Digital+Marketing" */
function jobsSearchHref(query) {
  return "/jobs?" + new URLSearchParams({ q: query });
}

const numberFormat = new Intl.NumberFormat("en-US");

/** stats из GET /home.php → карточки StatCard. Пока данных нет — прочерки */
function buildStats(stats) {
  const format = (value) => (stats ? numberFormat.format(value) : "—");
  return [
    { value: format(stats?.live_jobs), label: "Live Job", icon: "briefcase" },
    { value: format(stats?.companies), label: "Companies", icon: "buildings" },
    { value: format(stats?.candidates), label: "Candidates", icon: "users" },
    { value: format(stats?.new_jobs), label: "New Jobs", icon: "briefcase" },
  ];
}

/** popular из GET /home.php → ссылки на каталог с фильтром по категории */
function buildPopular(popular) {
  return popular.map((item) => ({
    title: item.title,
    positions: numberFormat.format(item.positions),
    href: "/jobs?" + new URLSearchParams({ category: item.slug }),
  }));
}

const suggestions = [
  { label: "Designer" },
  { label: "Developer" },
  { label: "Digital Marketing", isActive: true },
  { label: "Manager" },
  { label: "Analyst" },
].map((item) => ({ ...item, href: jobsSearchHref(item.label) }));

const howItWorksSteps = [
  {
    title: "Create account",
    description: "Sign up as a candidate in a minute: all you need is your name and email.",
    icon: "user-plus",
  },
  {
    title: "Upload CV/Resume",
    description: "Attach your resume in PDF or Word when you apply, no extra forms.",
    icon: "cloud-upload",
  },
  {
    title: "Find suitable job",
    description: "Add your skills to the profile and get jobs that match them first.",
    icon: "search-plus",
  },
  {
    title: "Apply job",
    description: "Apply in one click and follow the status of every application.",
    icon: "badge-check",
  },
];

function HomePage() {
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState("");
  const [locationQuery, setLocationQuery] = useState("");

  // Статистика и популярные категории из базы (Q2, Q3)
  const { data, loading, errors, reload } = useFetch(() => getHome(), []);
  const { user } = useAuth();

  function renderPopular() {
    if (loading) return <Loader label="Loading popular categories..." />;
    if (errors.form) {
      return (
        <div className="container">
          <Alert type="error" message={errors.form} onRetry={reload} />
        </div>
      );
    }
    if (data.popular.length === 0) {
      return (
        <div className="container">
          <Alert type="info" message="No categories yet." />
        </div>
      );
    }
    return (
      <PopularVacancies
        title="Most Popular Vacancies"
        positionsLabel="Open Positions"
        vacancies={buildPopular(data.popular)}
      />
    );
  }

  function handleSearchSubmit(event) {
    event.preventDefault();

    // Добавляем в адрес только заполненные поля (раздел 5.2)
    const params = new URLSearchParams();
    if (keyword.trim()) params.set("q", keyword.trim());
    if (locationQuery.trim()) params.set("location", locationQuery.trim());

    const queryString = params.toString();
    navigate(queryString ? "/jobs?" + queryString : "/jobs");
  }

  return (
    <main>
      <Hero
        title="Find a job that suits your interest & skills."
        description="Jobs from verified employers across Kazakhstan. Search by title, company or city and apply with your resume in a minute."
        keywordPlaceholder="Job title, Keyword..."
        locationPlaceholder="Your Location"
        keywordValue={keyword}
        locationValue={locationQuery}
        searchButtonLabel="Find Job"
        suggestionLabel="Suggestion:"
        suggestions={suggestions}
        illustrationSrc={heroIllustration}
        illustrationAlt="Person working on a laptop"
        stats={buildStats(data?.stats)}
        onKeywordChange={(event) => setKeyword(event.target.value)}
        onLocationChange={(event) => setLocationQuery(event.target.value)}
        onSearchSubmit={handleSearchSubmit}
      />
      {user?.role === "candidate" && <RecommendedJobs />}
      {renderPopular()}
      <HowItWorks title="How jobpilot work" steps={howItWorksSteps} />
    </main>
  );
}

export default HomePage;
