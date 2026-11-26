"use client";

import { Bell, CalendarClock, ChevronLeft, UserRoundGroup } from "lucide-react";
import Link from "next/link";
import { ReactNode } from "react";
import { ButtonLink } from "@/components/Button";
import CardsSkeleton from "@/components/CardsSkeleton";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import { formatDate, formatDateTime } from "@/lib/format";
import { DoctorPatients, NotificationFeed } from "@/lib/schemas";
import { useApi } from "@/lib/swr";

const card = "border rounded-2xl p-3 bg-white border-slate-200";

function Panel({ title, href, children }: { title: string; href: string; children: ReactNode }) {
  return (
    <section className={`${card} space-y-2`}>
      <div className="flex items-center justify-between">
        <h4 className="font-thmanyah-medium text-secondary">{title}</h4>
        <Link href={href} className="flex items-center text-sm text-primary-100">
          الكل
          <ChevronLeft size={15} />
        </Link>
      </div>
      {children}
    </section>
  );
}

export default function DashboardView() {
  const patients = useApi("doctor/patients/", DoctorPatients);
  const notifications = useApi("notifications/", NotificationFeed);

  const error = patients.error ?? notifications.error;
  if (error) {
    return (
      <ErrorState
        error={error}
        retry={() => {
          patients.mutate();
          notifications.mutate();
        }}
      />
    );
  }
  if (!patients.data || !notifications.data) return <CardsSkeleton count={3} />;

  const expiringSoon = [...patients.data].sort((a, b) => a.expires_at.localeCompare(b.expires_at)).slice(0, 3);
  const latest = notifications.data.results.slice(0, 4);

  return (
    <div className="space-y-3">
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="bg-primary-100 rounded-3xl p-3 text-white flex items-center gap-3">
          <UserRoundGroup size={30} />
          <div>
            <p className="text-3xl font-thmanyah-bold">{patients.data.length}</p>
            <p className="text-sm">مريض منحك الوصول حاليا</p>
          </div>
        </div>
        <div className="bg-accent border border-primary-50 rounded-3xl p-3 flex items-center justify-between gap-3">
          <p className="text-sm text-secondary">اطلب الوصول إلى سجل مريض برقمه الوطني أو رقم هاتفه.</p>
          <ButtonLink href="/doctor/request-access" variant="primary" className="shrink-0">
            طلب وصول
          </ButtonLink>
        </div>
      </div>
      <div className="grid lg:grid-cols-2 gap-3 items-start">
        <Panel title="وصول ينتهي قريبا" href="/doctor/patients">
          {expiringSoon.length === 0 ? (
            <EmptyState text="لا يوجد مرضى منحوك الوصول حاليا" Icon={CalendarClock} />
          ) : (
            expiringSoon.map(({ patient, access_id, expires_at }) => (
              <Link
                key={access_id}
                href={`/doctor/patients/${patient.id}`}
                className="flex justify-between gap-2 text-sm hover:bg-accent rounded-lg p-1"
              >
                <span className="text-secondary font-thmanyah-medium">{patient.full_name}</span>
                <span>ينتهي {formatDate(expires_at)}</span>
              </Link>
            ))
          )}
        </Panel>
        <Panel title={`آخر الإشعارات (${notifications.data.unread_count} غير مقروءة)`} href="/doctor/notifications">
          {latest.length === 0 ? (
            <EmptyState text="لا توجد إشعارات بعد" Icon={Bell} />
          ) : (
            latest.map((notification) => (
              <div key={notification.id} className="text-sm">
                <p className={notification.read_at === null ? "text-secondary font-thmanyah-medium" : "text-secondary"}>
                  {notification.title}
                </p>
                <p className="text-xs">{formatDateTime(notification.created_at)}</p>
              </div>
            ))
          )}
        </Panel>
      </div>
    </div>
  );
}
