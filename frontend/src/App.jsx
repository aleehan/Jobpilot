import { useState } from "react";
import { Routes, Route, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext.jsx";
import Header from "./components/Header/Header.jsx";
import Footer from "./components/Footer/Footer.jsx";
import ProtectedRoute from "./components/ProtectedRoute/ProtectedRoute.jsx";
import NotificationBell from "./components/NotificationBell/NotificationBell.jsx";

import HomePage from "./pages/HomePage/HomePage.jsx";
import LoginPage from "./pages/LoginPage/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage/RegisterPage.jsx";
import ProfilePage from "./pages/ProfilePage/ProfilePage.jsx";
import NotFoundPage from "./pages/NotFoundPage/NotFoundPage.jsx";
import JobsPage from "./pages/JobsPage/JobsPage.jsx";
import JobDetailsPage from "./pages/JobDetailsPage/JobDetailsPage.jsx";
import CompanyPage from "./pages/CompanyPage/CompanyPage.jsx";
import ApplySuccessPage from "./pages/ApplySuccessPage/ApplySuccessPage.jsx";
import MyApplicationsPage from "./pages/MyApplicationsPage/MyApplicationsPage.jsx";
import SavedJobsPage from "./pages/SavedJobsPage/SavedJobsPage.jsx";
import DashboardPage from "./pages/DashboardPage/DashboardPage.jsx";
import JobFormPage from "./pages/JobFormPage/JobFormPage.jsx";
import DashboardApplicationsPage from "./pages/DashboardApplicationsPage/DashboardApplicationsPage.jsx";
import AdminPage from "./pages/AdminPage/AdminPage.jsx";
import AdminUsersPage from "./pages/AdminUsersPage/AdminUsersPage.jsx";
import AdminJobsPage from "./pages/AdminJobsPage/AdminJobsPage.jsx";
import AdminCategoriesPage from "./pages/AdminCategoriesPage/AdminCategoriesPage.jsx";

import facebookIcon from "./assets/footer/facebook.svg";
import youtubeIcon from "./assets/footer/youtube.svg";
import instagramIcon from "./assets/footer/instagram.svg";
import twitterIcon from "./assets/footer/twitter.svg";

const footerColumns = [
  {
    title: "Quick Link",
    links: [
      { label: "Home", href: "/" },
      { label: "Find Job", href: "/jobs" },
      { label: "Sign In", href: "/login" },
      { label: "Create Account", href: "/register" },
    ],
  },
  {
    title: "Candidate",
    links: [
      { label: "Browse Jobs", href: "/jobs" },
      { label: "My Applications", href: "/my-applications" },
      { label: "Saved Jobs", href: "/saved-jobs" },
      { label: "Candidate Profile", href: "/profile" },
    ],
  },
  {
    title: "Employers",
    links: [
      { label: "Post a Job", href: "/dashboard/jobs/new" },
      { label: "Employer Dashboard", href: "/dashboard" },
      { label: "Applications", href: "/dashboard/applications" },
    ],
  },
  {
    title: "Categories",
    links: [
      { label: "Design", href: "/jobs?category=design" },
      { label: "Development", href: "/jobs?category=development" },
      { label: "Marketing", href: "/jobs?category=marketing" },
      { label: "Finance", href: "/jobs?category=finance" },
    ],
  },
];

const socials = [
  { label: "Facebook", href: "https://facebook.com", iconSrc: facebookIcon },
  { label: "YouTube", href: "https://youtube.com", iconSrc: youtubeIcon },
  { label: "Instagram", href: "https://instagram.com", iconSrc: instagramIcon },
  { label: "Twitter", href: "https://twitter.com", iconSrc: twitterIcon },
];

const AUTH_PATHS = ["/login", "/register"];

/** Пункты меню зависят от того, кто вошёл, и подсвечивается текущий раздел */
function getNavLinks(user, pathname) {
  const links = [
    { label: "Home", href: "/" },
    { label: "Find Job", href: "/jobs" },
  ];

  if (user?.role === "candidate") {
    links.push({ label: "My Applications", href: "/my-applications" });
    links.push({ label: "Saved Jobs", href: "/saved-jobs" });
  }
  if (user?.role === "employer") {
    links.push({ label: "Dashboard", href: "/dashboard" });
  }
  if (user?.role === "admin") {
    links.push({ label: "Admin", href: "/admin" });
  }

  return links.map((link) => ({
    ...link,
    // Главная активна только на "/", остальные — и на вложенных адресах (/jobs/5 → Find Job)
    isActive: link.href === "/" ? pathname === "/" : pathname.startsWith(link.href),
  }));
}

function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  // Запоминаем, на каком адресе открыли меню.
  // Сменился адрес — значения не совпадают, и меню закрывается само.
  const [menuOpenedAt, setMenuOpenedAt] = useState(null);
  const isMenuOpen = menuOpenedAt === location.pathname;

  const [searchQuery, setSearchQuery] = useState("");

  const isAuthPage = AUTH_PATHS.includes(location.pathname);

  function handleMenuToggle() {
    setMenuOpenedAt(isMenuOpen ? null : location.pathname);
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    const query = searchQuery.trim();
    setMenuOpenedAt(null);
    navigate(query ? "/jobs?" + new URLSearchParams({ q: query }) : "/jobs");
  }

  // Сначала уходим на главную: иначе ProtectedRoute текущей страницы
  // увидит user = null и перекинет на /login
  function handleLogout() {
    setMenuOpenedAt(null);
    navigate("/");
    logout();
  }

  return (
    <>
      {!isAuthPage && (
        <Header
          logoText="Jobpilot"
          logoHref="/"
          navLinks={getNavLinks(user, location.pathname)}
          phone="+7 (727) 355-00-00"
          searchPlaceholder="Job title, keyword, company"
          searchValue={searchQuery}
          signInLabel="Sign In"
          postJobLabel="Post A Job"
          menuOpenLabel="Open menu"
          menuCloseLabel="Close menu"
          isMenuOpen={isMenuOpen}
          userName={user ? user.first_name + " " + user.last_name : ""}
          profileHref="/profile"
          logoutLabel="Log Out"
          notifications={user ? <NotificationBell key={user.id} /> : null}
          onSearchChange={(event) => setSearchQuery(event.target.value)}
          onSearchSubmit={handleSearchSubmit}
          onSignInClick={() => navigate("/login")}
          onPostJobClick={() => navigate("/register")}
          onLogoutClick={handleLogout}
          onMenuToggle={handleMenuToggle}
        />
      )}

      <Routes>
        {/* Все */}
        <Route path="/" element={<HomePage />} />
        <Route path="/jobs" element={<JobsPage />} />
        <Route path="/jobs/:id" element={<JobDetailsPage />} />
        <Route path="/companies/:id" element={<CompanyPage />} />

        {/* Гость (страницы сами редиректят вошедшего на /) */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Любой вошедший */}
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />

        {/* Соискатель */}
        <Route
          path="/apply/success"
          element={
            <ProtectedRoute role="candidate">
              <ApplySuccessPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-applications"
          element={
            <ProtectedRoute role="candidate">
              <MyApplicationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/saved-jobs"
          element={
            <ProtectedRoute role="candidate">
              <SavedJobsPage />
            </ProtectedRoute>
          }
        />

        {/* Работодатель */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute role="employer">
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/jobs/new"
          element={
            <ProtectedRoute role="employer">
              <JobFormPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/jobs/:id/edit"
          element={
            <ProtectedRoute role="employer">
              <JobFormPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/applications"
          element={
            <ProtectedRoute role="employer">
              <DashboardApplicationsPage />
            </ProtectedRoute>
          }
        />

        {/* Администратор */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute role="admin">
              <AdminPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/users"
          element={
            <ProtectedRoute role="admin">
              <AdminUsersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/jobs"
          element={
            <ProtectedRoute role="admin">
              <AdminJobsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/categories"
          element={
            <ProtectedRoute role="admin">
              <AdminCategoriesPage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>

      {!isAuthPage && (
        <Footer
          logoText="Jobpilot"
          logoHref="/"
          phoneLabel="Call now:"
          phone="+7 (727) 355-00-00"
          address="59 Tole bi St, Almaty, Kazakhstan"
          columns={footerColumns}
          copyright={`© ${new Date().getFullYear()} Jobpilot - Job Portal. All rights reserved`}
          socials={socials}
        />
      )}
    </>
  );
}

export default App;
