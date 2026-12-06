import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getNotifications, markNotificationsRead } from "../../api/notifications.js";
import "./NotificationBell.css";

const POLL_INTERVAL_MS = 60_000;

/** "2026-12-07 10:15:00" → "5 min ago" / "3 h ago" / "2 days ago" */
function timeAgo(value) {
  const minutes = Math.floor((Date.now() - new Date(value.replace(" ", "T")).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

/**
 * Колокольчик в шапке: число непрочитанных и список последних уведомлений.
 * Обновляется при переходе между страницами и раз в минуту.
 */
function NotificationBell() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [data, setData] = useState({ unread_count: 0, items: [] });
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    let isCancelled = false;
    const load = () =>
      getNotifications().then((result) => {
        if (!isCancelled && result.ok) setData(result.data);
      });
    load();
    const timer = setInterval(load, POLL_INTERVAL_MS);
    return () => {
      isCancelled = true;
      clearInterval(timer);
    };
  }, [pathname]);

  // Клик мимо списка или Esc закрывают его
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleClick = (event) => {
      if (!rootRef.current?.contains(event.target)) setIsOpen(false);
    };
    const handleKey = (event) => event.key === "Escape" && setIsOpen(false);
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [isOpen]);

  function handleToggle() {
    const next = !isOpen;
    setIsOpen(next);
    // Открыли список — непрочитанные считаются прочитанными (подсветка остаётся до следующей загрузки)
    if (next && data.unread_count > 0) {
      markNotificationsRead();
      setData({ ...data, unread_count: 0 });
    }
  }

  function handleItemClick(item) {
    setIsOpen(false);
    navigate(item.link);
  }

  const label =
    data.unread_count > 0 ? `Notifications, ${data.unread_count} unread` : "Notifications";

  return (
    <div className="notification-bell" ref={rootRef}>
      <button
        type="button"
        className="notification-bell__button"
        aria-label={label}
        aria-expanded={isOpen}
        onClick={handleToggle}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M6 17h12l-1.5-2V10a4.5 4.5 0 0 0-9 0v5L6 17z M10 20h4"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {data.unread_count > 0 && (
          <span className="notification-bell__count">
            {data.unread_count > 9 ? "9+" : data.unread_count}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="notification-bell__panel">
          <p className="notification-bell__title">Notifications</p>
          {data.items.length === 0 ? (
            <p className="notification-bell__empty">No notifications yet.</p>
          ) : (
            <ul className="notification-bell__list">
              {data.items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={
                      "notification-bell__item" +
                      (item.is_read ? "" : " notification-bell__item--unread")
                    }
                    onClick={() => handleItemClick(item)}
                  >
                    <span className="notification-bell__message">{item.message}</span>
                    <span className="notification-bell__time">{timeAgo(item.created_at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default NotificationBell;
