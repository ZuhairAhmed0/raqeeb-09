"use client";

import { NotificationFeed } from "@/lib/schemas";
import { useApi } from "@/lib/swr";

export default function UnreadBadge() {
  const { data } = useApi("notifications/", NotificationFeed, { refreshInterval: 60000 });
  if (!data?.unread_count) return null;
  return (
    <span className="min-w-5 h-5 px-1.5 rounded-full bg-red-500 text-white text-xs grid place-items-center">
      {data.unread_count}
    </span>
  );
}
