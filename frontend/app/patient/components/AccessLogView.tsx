"use client";

import { History } from "lucide-react";
import CardsSkeleton from "@/components/CardsSkeleton";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import { ACCESS_ACTION_LABELS, formatDateTime } from "@/lib/format";
import { AccessLog } from "@/lib/schemas";
import { useApi } from "@/lib/swr";

export default function AccessLogView() {
  const { data, error, mutate } = useApi("patient/access-log/", AccessLog);
  if (error) return <ErrorState error={error} retry={() => mutate()} />;
  if (!data) return <CardsSkeleton count={4} />;
  if (data.length === 0) return <EmptyState text="لم يصل أي طبيب إلى سجلك بعد" Icon={History} />;

  return (
    <div className="border rounded-2xl bg-white border-slate-200 divide-y divide-slate-100">
      {data.map((entry) => (
        <div key={entry.id} className="p-2 text-sm">
          <div className="flex justify-between gap-2">
            <h5 className="font-thmanyah-medium text-secondary">{entry.doctor.full_name}</h5>
            <span className="text-xs shrink-0">{formatDateTime(entry.created_at)}</span>
          </div>
          <p>{ACCESS_ACTION_LABELS[entry.action]}</p>
        </div>
      ))}
    </div>
  );
}
