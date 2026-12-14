"use client";

import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useNotificationSocket } from "@/hooks/use-notification-socket";
import { useDonationSocket } from "@/hooks/use-donation-socket";

interface WebSocketContextValue {
  notifications: ReturnType<typeof useNotificationSocket>;
  donations: ReturnType<typeof useDonationSocket>;
}

const WebSocketContext = createContext<WebSocketContextValue | null>(null);
const subscribeToMount = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;

export function useWebSocketContext() {
  const ctx = useContext(WebSocketContext);
  if (!ctx) {
    throw new Error("useWebSocketContext must be used within WebSocketProvider");
  }
  return ctx;
}

export default function WebSocketProvider({ children }: { children: ReactNode }) {
  const mounted = useSyncExternalStore(
    subscribeToMount,
    getClientMounted,
    getServerMounted,
  );

  const notifications = useNotificationSocket();
  const donations = useDonationSocket();

  if (!mounted) {
    return <>{children}</>;
  }

  return (
    <WebSocketContext.Provider value={{ notifications, donations }}>
      {children}
    </WebSocketContext.Provider>
  );
}
