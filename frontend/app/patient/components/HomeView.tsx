"use client";

import { Bell, CalendarClock, ListChecks, Pill, Tablets } from "lucide-react";
import Link from "next/link";
import { ReactNode } from "react";
import ActionButton from "@/components/ActionButton";
import CardsSkeleton from "@/components/CardsSkeleton";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import {
  CHECK_TYPE_LABELS,
  DOSE_STATUS_LABELS,
  formatDays,
  formatTime,
  formatWeekday,
  khartoumDate,
} from "@/lib/format";
import { Dose, PatientMe, ScheduledCheck, Today } from "@/lib/schemas";
import { useApi } from "@/lib/swr";
import { markDose } from "../actions";

const keys = ["patient/today/"];
const card = "border rounded-2xl p-2 bg-white border-slate-200";
const DAY_MS = 24 * 60 * 60 * 1000;

const statusColors: Record<Dose["status"], string> = {
  upcoming: "bg-slate-100 text-slate-600",
  due: "bg-amber-50 text-amber-700",
  taken: "bg-primary-50 text-primary-200",
  missed: "bg-red-50 text-red-600",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2 mb-4">
      <h4 className="text-xs font-thmanyah-bold">{title}</h4>
      {children}
    </div>
  );
}

function daysLate(check: ScheduledCheck, now: string) {
  return Math.round((Date.parse(khartoumDate(now)) - Date.parse(check.due_date)) / DAY_MS);
}

function Hero({ today }: { today: Today }) {
  const me = useApi("me/profile/", PatientMe);
  const firstName = me.data?.profile.full_name.split(" ")[0];
  return (
    <div className="bg-primary-100 rounded-3xl p-3 text-white">
      <div className="flex justify-between">
        <div>
          <h2 className="text-xl font-thmanyah-bold">{firstName ? `مرحباً، ${firstName}` : "مرحباً"}</h2>
          <p className="text-xs text-primary-50 mb-2">{formatWeekday(today.now)}</p>
        </div>
        <Link
          href="/patient/notifications"
          aria-label="الإشعارات"
          className="size-8 bg-white/30 rounded-full grid place-items-center relative"
        >
          <Bell size={18} />
          {today.unread_count > 0 && (
            <span className="absolute -top-1 -left-1 min-w-4 h-4 px-1 rounded-full bg-red-500 text-[10px] grid place-items-center">
              {today.unread_count}
            </span>
          )}
        </Link>
      </div>
      <p className="flex items-center text-sm gap-2">
        <Pill size={15} /> جرعات اليوم: {today.today_doses.length}
      </p>
      <p className="flex items-center text-sm gap-2">
        <ListChecks size={15} /> فحوصات مستحقة: {today.checks_due.length}
      </p>
    </div>
  );
}

export default function HomeView() {
  const { data, error, mutate } = useApi("patient/today/", Today, { refreshInterval: 60000 });
  if (error) {
    return (
      <section className="p-3">
        <ErrorState error={error} retry={() => mutate()} />
      </section>
    );
  }
  if (!data) {
    return (
      <section className="p-3">
        <CardsSkeleton count={4} />
      </section>
    );
  }

  const hasAlerts = data.running_out.length > 0 || data.checks_due.length > 0;

  return (
    <>
      <section className="p-3">
        <Hero today={data} />
      </section>
      <section className="p-3">
        <Section title="مستحق الآن">
          {data.due_now.length === 0 ? (
            <EmptyState text="لا توجد جرعات مستحقة الآن" Icon={Pill} />
          ) : (
            data.due_now.map((dose) => (
              <div className={card} key={dose.id}>
                <div className="flex justify-between mb-2">
                  <h5 className="font-thmanyah-medium text-secondary">
                    {dose.medicine_name} <span dir="ltr">{dose.strength}</span>
                  </h5>
                  <span className="text-xs">{formatTime(dose.scheduled_at)}</span>
                </div>
                <p className="flex text-sm gap-2 items-center mb-3">
                  <Tablets size={15} /> {dose.units_per_dose} وحدة
                </p>
                <div className="flex gap-2">
                  <ActionButton
                    variant="primary"
                    className="flex-1"
                    action={() => markDose(dose.id, "taken")}
                    keys={keys}
                  >
                    أخذتها
                  </ActionButton>
                  <ActionButton className="flex-1" action={() => markDose(dose.id, "missed")} keys={keys}>
                    فاتتني
                  </ActionButton>
                </div>
              </div>
            ))
          )}
        </Section>
        <Section title="تنبيهات المتابعة">
          {!hasAlerts && <EmptyState text="لا توجد تنبيهات" Icon={CalendarClock} />}
          {data.running_out.length > 0 && (
            <div className={card}>
              <h5 className="font-thmanyah-medium text-secondary mb-2">أدوية قاربت على النفاد</h5>
              <div className="space-y-1">
                {data.running_out.map((item) => (
                  <div className="flex justify-between text-sm" key={item.prescription_id}>
                    <p className="text-secondary">
                      {item.medicine_name} <span dir="ltr">{item.strength}</span>
                    </p>
                    <span>ينفد خلال {formatDays(item.days_left)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {data.checks_due.length > 0 && (
            <Link href="/patient/checks" className={`${card} block`}>
              <h5 className="font-thmanyah-medium text-secondary mb-2">فحوصات مستحقة</h5>
              <div className="space-y-1">
                {data.checks_due.map((check) => (
                  <div className="flex justify-between text-sm" key={check.id}>
                    <p className="text-secondary">{CHECK_TYPE_LABELS[check.check_type]}</p>
                    {check.is_overdue ? (
                      <span className="text-red-600">متأخر {formatDays(daysLate(check, data.now))}</span>
                    ) : (
                      <span>اليوم</span>
                    )}
                  </div>
                ))}
              </div>
            </Link>
          )}
        </Section>
        <Section title="بقية اليوم">
          {data.today_doses.length === 0 ? (
            <EmptyState text="لا توجد جرعات اليوم" Icon={Pill} />
          ) : (
            <div className={`${card} py-3 text-sm space-y-2`}>
              {data.today_doses.map((dose) => (
                <div className="flex justify-between items-center gap-2" key={dose.id}>
                  <h5 className="font-thmanyah-medium text-secondary">
                    {dose.medicine_name} <span dir="ltr">{dose.strength}</span>
                  </h5>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-xs px-2.5 py-1 rounded-full ${statusColors[dose.status]}`}>
                      {DOSE_STATUS_LABELS[dose.status]}
                    </span>
                    <span>{formatTime(dose.scheduled_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>
      </section>
    </>
  );
}
