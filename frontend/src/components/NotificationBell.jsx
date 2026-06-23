import { useState } from 'react';

export default function NotificationBell({ notifications, onDismiss }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="notification-bell">
      <button onClick={() => setOpen((o) => !o)} className="bell-btn">
        🔔
        {notifications.length > 0 && <span className="badge-count">{notifications.length}</span>}
      </button>

      {open && (
        <div className="notification-dropdown">
          {notifications.length === 0 ? (
            <p className="empty-state">No new notifications</p>
          ) : (
            notifications.map((n, i) => (
              <div className="notification-item" key={i}>
                <p>{n.message}</p>
                <button onClick={() => onDismiss(i)}>Dismiss</button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
