"use client";

import { CalendarClock, ListChecks, Repeat, Stethoscope } from "lucide-react";
import ActionButton from "@/components/ActionButton";
import CardsSkeleton from "@/components/CardsSkeleton";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import { CHECK_TYPE_LABELS, formatDate, formatDays } from "@/lib/format";
import { ScheduledChecks } from "@/lib/schemas";
import { useApi } from "@/lib/swr";
import { markCheckDone } from "../actions";

const keys = ["patient/checks/", "patient/today/"];
const row = "flex text-sm items-center gap-2";

export default function ChecksView() {
  const { data, error, mutate } = useApi("patient/checks/", ScheduledChecks);
  if (error) return <ErrorState error={error} retry={() => mutate()} />;
  if (!data) return <CardsSkeleton />;
  if (data.length === 0) return <EmptyState text="لا توجد فحوصات قادمة" Icon={ListChecks} />;

  return (
    <div className="space-y-2">
      {data.map((check) => (
        <div key={check.id} className="border rounded-2xl p-2 bg-white border-slate-200 space-y-1">
          <div className="flex justify-between items-center gap-2">
            <h5 className="font-thmanyah-medium text-secondary">{CHECK_TYPE_LABELS[check.check_type]}</h5>
            {check.is_overdue && (
              <span className="text-xs px-2.5 py-1 rounded-full bg-red-50 text-red-600 shrink-0">متأخر</span>
            )}
          </div>
          <p className={row}>
            <CalendarClock size={15} />
            موعده {formatDate(check.due_date)}
          </p>
          <p className={row}>
            <Repeat size={15} />
            {check.repeat_every_days === null ? "مرة واحدة" : `يتكرر كل ${formatDays(check.repeat_every_days)}`}
          </p>
          <p className={row}>
            <Stethoscope size={15} />
            {check.doctor.full_name}
          </p>
          <ActionButton variant="primary" className="pt-1" action={() => markCheckDone(check.id)} keys={keys}>
            تم
          </ActionButton>
        </div>
      ))}
    </div>
  );
}
