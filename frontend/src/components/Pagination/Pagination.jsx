import "./Pagination.css";

/**
 * Список номеров страниц: первая, последняя и соседи текущей, между ними «…».
 * Например при page=5, pages=10: [1, "…", 4, 5, 6, "…", 10]
 */
function getPageItems(page, pages) {
  const numbers = new Set([1, pages, page - 1, page, page + 1]);
  const sorted = [...numbers].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);

  const items = [];
  sorted.forEach((n, index) => {
    if (index > 0 && n - sorted[index - 1] > 1) items.push("…");
    items.push(n);
  });
  return items;
}

/**
 * @typedef {Object} PaginationProps
 * @property {number} [page] текущая страница (с 1)
 * @property {number} [pages] всего страниц
 * @property {(page: number) => void} [onChange] выбор страницы
 * @property {string} [label] подпись для скринридеров
 */

/** @param {PaginationProps} props */
function Pagination({ page = 1, pages = 1, onChange = () => {}, label = "Pagination" }) {
  if (pages <= 1) return null;

  return (
    <nav className="pagination" aria-label={label}>
      <button
        type="button"
        className="pagination__button"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        Previous
      </button>

      <ul className="pagination__list">
        {getPageItems(page, pages).map((item, index) =>
          item === "…" ? (
            <li key={"gap-" + index} className="pagination__gap" aria-hidden="true">
              …
            </li>
          ) : (
            <li key={item}>
              <button
                type="button"
                className={
                  item === page ? "pagination__page pagination__page--active" : "pagination__page"
                }
                aria-current={item === page ? "page" : undefined}
                onClick={() => onChange(item)}
              >
                {item}
              </button>
            </li>
          ),
        )}
      </ul>

      <button
        type="button"
        className="pagination__button"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
      >
        Next
      </button>
    </nav>
  );
}

export default Pagination;
