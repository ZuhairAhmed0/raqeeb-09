"use client";

import { CalendarClock, Clock, Package, Pill, Stethoscope, TriangleAlert } from "lucide-react";
import CardsSkeleton from "@/components/CardsSkeleton";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import { formatDate, formatDays } from "@/lib/format";
import { Prescription, Prescriptions } from "@/lib/schemas";
import { useApi } from "@/lib/swr";

const row = "flex text-sm items-center gap-2";

function PrescriptionCard({ prescription }: { prescription: Prescription }) {
  const stopped = prescription.status === "stopped";
  return (
    <div className="border rounded-2xl p-2 bg-white border-slate-200 space-y-1">
      <div className="flex justify-between items-start gap-2">
        <h5 className="font-thmanyah-medium text-secondary">
          {prescription.medicine_name} <span dir="ltr">{prescription.strength}</span>
        </h5>
        {!stopped && (
          <span className="text-lg font-thmanyah-bold text-primary-100 shrink-0">
            {prescription.percent_taken === null ? (
              <span className="text-xs font-thmanyah-regular text-text-muted">لا جرعات بعد</span>
            ) : (
              `${prescription.percent_taken}%`
            )}
          </span>
        )}
      </div>
      <p className={row}>
        <Pill size={15} />
        {prescription.units_per_dose} وحدة
      </p>
      <p className={row}>
        <Clock size={15} />
        {prescription.times_of_day.join("، ")}
      </p>
      <p className={row}>
        <CalendarClock size={15} />
        من {formatDate(prescription.start_date)} إلى {formatDate(prescription.end_date)}
      </p>
      {prescription.instructions && <p className="text-sm">{prescription.instructions}</p>}
      <p className={row}>
        <Stethoscope size={15} />
        {prescription.doctor.full_name}
      </p>
      {stopped ? (
        <p className="text-sm text-red-600">
          أوقفت{prescription.stopped_at && ` في ${formatDate(prescription.stopped_at)}`}: {prescription.stop_reason}
        </p>
      ) : (
        <>
          <p className={row}>
            <Package size={15} />
            المتبقي {prescription.remaining_quantity} وحدة، تكفي {formatDays(prescription.days_left)}
          </p>
          {prescription.running_out && (
            <p className="flex text-sm items-center gap-2 text-red-600">
              <TriangleAlert size={15} />
              ينفد خلال {formatDays(prescription.days_left)}، راجع طبيبك
            </p>
          )}
        </>
      )}
    </div>
  );
}

export default function MedicinesView() {
  const { data, error, mutate } = useApi("patient/prescriptions/", Prescriptions);
  if (error) return <ErrorState error={error} retry={() => mutate()} />;
  if (!data) return <CardsSkeleton />;
  if (data.length === 0) return <EmptyState text="لا توجد أدوية موصوفة بعد" Icon={Pill} />;

  const active = data.filter((prescription) => prescription.status === "active");
  const stopped = data.filter((prescription) => prescription.status === "stopped");

  return (
    <div className="space-y-4">
      {active.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-thmanyah-bold">الأدوية الحالية</h4>
          {active.map((prescription) => (
            <PrescriptionCard key={prescription.id} prescription={prescription} />
          ))}
        </div>
      )}
      {stopped.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-thmanyah-bold">أدوية موقوفة</h4>
          {stopped.map((prescription) => (
            <PrescriptionCard key={prescription.id} prescription={prescription} />
          ))}
        </div>
      )}
    </div>
  );
}
