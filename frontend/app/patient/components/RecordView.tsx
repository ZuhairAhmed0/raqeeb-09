"use client";

import { FileText } from "lucide-react";
import CardsSkeleton from "@/components/CardsSkeleton";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import ProfileCard from "@/components/ProfileCard";
import TimelineList from "@/components/TimelineList";
import { PatientMe, Timeline } from "@/lib/schemas";
import { useApi } from "@/lib/swr";

export default function RecordView() {
  const me = useApi("me/profile/", PatientMe);
  const records = useApi("patient/records/", Timeline);

  return (
    <>
      <section className="p-3">
        {me.error ? (
          <ErrorState error={me.error} retry={() => me.mutate()} />
        ) : me.data ? (
          <ProfileCard profile={me.data.profile} />
        ) : (
          <CardsSkeleton count={1} />
        )}
      </section>
      <section className="p-3">
        <h4 className="font-thmanyah-medium text-secondary mb-2">السجل</h4>
        {records.error ? (
          <ErrorState error={records.error} retry={() => records.mutate()} />
        ) : !records.data ? (
          <CardsSkeleton />
        ) : records.data.length === 0 ? (
          <EmptyState text="لا توجد سجلات بعد" Icon={FileText} />
        ) : (
          <TimelineList items={records.data} />
        )}
      </section>
    </>
  );
}
