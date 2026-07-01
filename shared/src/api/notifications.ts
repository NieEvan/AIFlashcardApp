import { api } from "./client";
import type { Notification } from "../types";

export async function fetchNotifications(): Promise<Notification[]> {
  return api.get<Notification[]>("/notifications");
}

export async function fetchUnreadCount(): Promise<number> {
  const data = await api.get<{ count?: number; unread_count?: number }>(
    "/notifications/unread-count"
  );
  return data.count ?? data.unread_count ?? 0;
}

export async function markNotificationRead(id: string): Promise<void> {
  await api.put(`/notifications/${id}/read`);
}

export async function markAllRead(): Promise<void> {
  await api.put("/notifications/read-all");
}
