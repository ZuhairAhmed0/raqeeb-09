"use client";

import { BellOff, CalendarClock, LucideIcon, Pill, ShieldCheck, UserRoundKey } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSWRConfig } from "swr";
import { twMerge } from "tailwind-merge";
import { ActionResult } from "@/lib/forms";
import { formatDateTime } from "@/lib/format";
import { Notification, NotificationFeed } from "@/lib/schemas";
import { useApi } from "@/lib/swr";
import CardsSkeleton from "./CardsSkeleton";
import EmptyState from "./EmptyState";
import ErrorState from "./ErrorState";

type Props = {
  keys: string[];
  readNotification: (id: number) => Promise<ActionResult>;
};

const ICONS: Record<Notification["notification_type"], LucideIcon> = {
  access_requested: UserRoundKey,
  access_approved: ShieldCheck,
  prescription_added: Pill,
  check_scheduled: CalendarClock,
};

export default function NotificationList({ keys, readNotification }: Props) {
  const { data, error, mutate } = useApi("notifications/", NotificationFeed);
  const { mutate: mutateKey } = useSWRConfig();
  const router = useRouter();
  const [openingId, setOpeningId] = useState<number | null>(null);

  async function open(notification: Notification) {
    setOpeningId(notification.id);
    if (notification.read_at === null) {
      await readNotification(notification.id);
      await Promise.all(keys.map((key) => mutateKey(key)));
    }
    if (notification.link) router.push(notification.link);
    setOpeningId(null);
  }

  if (error) return <ErrorState error={error} retry={() => mutate()} />;
  if (!data) return <CardsSkeleton />;
  if (data.results.length === 0) return <EmptyState text="لا توجد إشعارات بعد" Icon={BellOff} />;
  return (
    <ul className="space-y-2">
      {data.results.map((notification) => {
        const Icon = ICONS[notification.notification_type];
        const unread = notification.read_at === null;
        return (
          <li key={notification.id}>
            <button
              type="button"
              onClick={() => open(notification)}
              disabled={openingId !== null}
              className={twMerge(
                "w-full text-right flex gap-2 border rounded-2xl p-2 duration-150 disabled:opacity-60",
                unread ? "bg-accent border-primary-50" : "bg-white border-slate-200",
              )}
            >
              <span className="size-8 shrink-0 rounded-full bg-primary-50 text-primary-100 grid place-items-center">
                <Icon size={17} />
              </span>
              <span className="flex-1 space-y-0.5">
                <span className="flex items-center justify-between gap-2">
                  <span className="font-thmanyah-medium text-secondary">{notification.title}</span>
                  {unread && <span className="size-2 rounded-full bg-primary-100" aria-label="غير مقروء" />}
                </span>
                <span className="block text-sm">{notification.body}</span>
                <span className="block text-xs">{formatDateTime(notification.created_at)}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
