// Custom hook that opens a WebSocket connection once the user is logged in,
// listens for pushed notifications, and reconnects automatically if the
// connection drops (common on mobile/flaky campus wifi).

import { useEffect, useRef, useState } from 'react';
import { getToken } from '../api/client';

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:4000';

export function useNotifications(isLoggedIn) {
  const [liveNotifications, setLiveNotifications] = useState([]);
  const wsRef = useRef(null);
  const reconnectTimer = useRef(null);

  useEffect(() => {
    if (!isLoggedIn) return;

    function connect() {
      const token = getToken();
      if (!token) return;

      const ws = new WebSocket(`${WS_URL}/ws?token=${token}`);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === 'connected') return; // handshake ack, not a real notification
        setLiveNotifications((prev) => [data, ...prev].slice(0, 20));
      };

      ws.onclose = () => {
        // Reconnect after a short delay rather than immediately,
        // to avoid hammering the server if it's actually down.
        reconnectTimer.current = setTimeout(connect, 3000);
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connect();

    return () => {
      clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [isLoggedIn]);

  function dismiss(index) {
    setLiveNotifications((prev) => prev.filter((_, i) => i !== index));
  }

  return { liveNotifications, dismiss };
}
