import { useFetch } from "../../hooks/useFetch.js";
import { getReports } from "../../api/reports.js";
import AdminSidebar from "../../components/AdminSidebar/AdminSidebar.jsx";
import StatCard from "../../components/StatCard/StatCard.jsx";
import StatusBadge from "../../components/StatusBadge/StatusBadge.jsx";
import Loader from "../../components/Loader/Loader.jsx";
import Alert from "../../components/Alert/Alert.jsx";
import "./AdminPage.css";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const ROLES = ["candidate", "employer", "admin"];

/** [{ month, role, users }] → [{ month, candidate, employer, admin, total }] для таблицы */
function pivotRegistrations(rows) {
  const byMonth = new Map();
  for (const row of rows) {
    const item = byMonth.get(row.month) ?? {
      month: row.month,
      candidate: 0,
      employer: 0,
      admin: 0,
      total: 0,
    };
    item[row.role] = row.users;
    item.total += row.users;
    byMonth.set(row.month, item);
  }
  return [...byMonth.values()];
}

/** Таблица отчёта с подписью и пустым состоянием */
function ReportTable({ id, title, note, columns, rows, emptyText }) {
  return (
    <section className="admin-page__panel" aria-labelledby={id}>
      <header className="admin-page__panel-heading">
        <h2 className="admin-page__section-title" id={id}>
          {title}
        </h2>
        {note && <p className="admin-page__note">{note}</p>}
      </header>
      {rows.length === 0 ? (
        <p className="admin-page__empty">{emptyText}</p>
      ) : (
        <div className="admin-page__table-wrap" role="region" aria-labelledby={id} tabIndex={0}>
          <table className="admin-page__table">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th
                    scope="col"
                    key={column.key}
                    className={column.numeric ? "admin-page__cell--numeric" : undefined}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index}>
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={column.numeric ? "admin-page__cell--numeric" : undefined}
                    >
                      {column.render ? column.render(row) : row[column.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function AdminPage() {
  const { data, loading, errors, reload } = useFetch(() => getReports(), []);

  function renderReports() {
    if (loading && !data) return <Loader label="Loading reports..." />;
    if (errors.form) return <Alert type="error" message={errors.form} onRetry={reload} />;

    const { totals } = data;
    const cards = [
      { value: totals.users, label: "Users", icon: "users" },
      { value: totals.active_jobs, label: "Active jobs", icon: "briefcase" },
      { value: totals.applications, label: "Applications", icon: "users" },
      { value: totals.companies, label: "Companies", icon: "briefcase" },
    ];
    const facts = [
      { label: "Candidates", value: totals.candidates },
      { label: "Employers", value: totals.employers },
      { label: "Blocked users", value: totals.blocked_users },
      { label: "All jobs (incl. inactive)", value: totals.jobs },
      { label: "New jobs, last 7 days", value: totals.new_jobs_7d },
      { label: "New applications, last 7 days", value: totals.new_applications_7d },
    ];
    const maxByStatus = Math.max(
      1,
      ...data.applications_by_status.map((item) => item.applications),
    );

    return (
      <>
        <div className="admin-page__stats">
          {cards.map((card) => (
            <StatCard key={card.label} {...card} />
          ))}
        </div>

        <div className="admin-page__overview">
          <section className="admin-page__panel" aria-labelledby="facts-title">
            <header className="admin-page__panel-heading">
              <h2 className="admin-page__section-title" id="facts-title">
                Platform at a glance
              </h2>
            </header>
            <dl className="admin-page__facts">
              {facts.map((fact) => (
                <div className="admin-page__fact" key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="admin-page__panel" aria-labelledby="status-title">
            <header className="admin-page__panel-heading">
              <h2 className="admin-page__section-title" id="status-title">
                Applications by status
              </h2>
            </header>
            {data.applications_by_status.length === 0 ? (
              <p className="admin-page__empty">No applications yet.</p>
            ) : (
              <ul className="admin-page__bars">
                {data.applications_by_status.map((item) => (
                  <li className="admin-page__bar-row" key={item.status}>
                    <StatusBadge status={item.status} />
                    <span className="admin-page__bar" aria-hidden="true">
                      <span
                        className={`admin-page__bar-fill admin-page__bar-fill--${item.status}`}
                        style={{ width: `${(item.applications / maxByStatus) * 100}%` }}
                      />
                    </span>
                    <span className="admin-page__bar-value">{item.applications}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <ReportTable
          id="categories-title"
          title="Salaries by category"
          note="Active jobs only; categories with at least 2 jobs"
          emptyText="No category has 2 or more active jobs yet."
          rows={data.by_category}
          columns={[
            { key: "category", label: "Category" },
            { key: "jobs", label: "Jobs", numeric: true },
            {
              key: "avg_max_salary",
              label: "Avg. max salary",
              numeric: true,
              render: (row) => money.format(row.avg_max_salary),
            },
            {
              key: "top_salary",
              label: "Top salary",
              numeric: true,
              render: (row) => money.format(row.top_salary),
            },
          ]}
        />

        <ReportTable
          id="companies-title"
          title="Top companies by applications"
          note="Top 5 companies that received at least one application"
          emptyText="No company has received applications yet."
          rows={data.top_companies}
          columns={[
            { key: "company", label: "Company" },
            { key: "employer_email", label: "Employer" },
            { key: "jobs", label: "Jobs", numeric: true },
            { key: "applications", label: "Applications", numeric: true },
          ]}
        />

        <ReportTable
          id="registrations-title"
          title="Registrations by month"
          emptyText="No registrations yet."
          rows={pivotRegistrations(data.registrations_by_month)}
          columns={[
            { key: "month", label: "Month" },
            ...ROLES.map((role) => ({
              key: role,
              label: role[0].toUpperCase() + role.slice(1) + "s",
              numeric: true,
            })),
            { key: "total", label: "Total", numeric: true },
          ]}
        />
      </>
    );
  }

  return (
    <main className="admin-page">
      <div className="container admin-page__layout">
        <AdminSidebar />
        <section className="admin-page__content" aria-labelledby="admin-title">
          <header className="admin-page__heading">
            <div>
              <h1 className="admin-page__title" id="admin-title">
                Reports
              </h1>
              <p className="admin-page__subtitle">
                Live figures from the database: users, jobs and applications.
              </p>
            </div>
            <button
              type="button"
              className="admin-page__refresh"
              onClick={reload}
              disabled={loading}
            >
              {loading ? "Refreshing..." : "Refresh"}
            </button>
          </header>
          {renderReports()}
        </section>
      </div>
    </main>
  );
}

export default AdminPage;
