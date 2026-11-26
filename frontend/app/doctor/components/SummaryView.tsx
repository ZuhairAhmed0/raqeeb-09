"use client";

import { AlertTriangle, CalendarClock, ClipboardList, FileText, Pill, Repeat } from "lucide-react";
import { useParams } from "next/navigation";
import { ReactNode } from "react";
import { ButtonLink } from "@/components/Button";
import CardsSkeleton from "@/components/CardsSkeleton";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import ProfileCard from "@/components/ProfileCard";
import TimelineList from "@/components/TimelineList";
import { CHECK_TYPE_LABELS, formatDate, formatDateTime, formatDays, formatResultValue } from "@/lib/format";
import { CheckResult, DoctorMe, DoctorSummary, Prescription, ScheduledCheck } from "@/lib/schemas";
import { useApi } from "@/lib/swr";
import UploadDocument from "@/app/patient/components/UploadDocument";
import { uploadPatientDocument } from "../actions";
import CheckForm from "./CheckForm";
import PrescriptionForm from "./PrescriptionForm";
import ResultForm from "./ResultForm";
import StopPrescription from "./StopPrescription";

const card = "border rounded-2xl p-2 bg-white border-slate-200";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h4 className="text-xs font-thmanyah-bold">{title}</h4>
      {children}
    </section>
  );
}

function PrescriptionCard({ prescription, stop }: { prescription: Prescription; stop?: ReactNode }) {
  return (
    <div className={card}>
      <div className="flex justify-between gap-2">
        <div>
          <h5 className="font-thmanyah-medium text-secondary">
            {prescription.medicine_name} <span dir="ltr">{prescription.strength}</span>
          </h5>
          <p className="text-xs">
            {prescription.units_per_dose} وحدة عند {prescription.times_of_day.join("، ")}
          </p>
          <p className="text-xs">
            حتى {formatDate(prescription.end_date)}، بواسطة {prescription.doctor.full_name}
          </p>
        </div>
        <div className="text-left shrink-0">
          {prescription.percent_taken === null ? (
            <p className="text-sm">لا جرعات بعد</p>
          ) : (
            <>
              <p className="text-3xl font-thmanyah-bold text-primary-100" dir="ltr">
                {prescription.percent_taken}%
              </p>
              <p className="text-xs">
                أخذ {prescription.taken_count} من {prescription.due_count}
              </p>
            </>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 mt-2 text-sm">
        <span className="flex items-center gap-1">
          <Pill size={15} />
          المتبقي {prescription.remaining_quantity}
        </span>
        {prescription.running_out ? (
          <span className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-red-50 text-red-600">
            <AlertTriangle size={13} />
            ينفد خلال {formatDays(prescription.days_left)}
          </span>
        ) : (
          <span>يكفي {formatDays(prescription.days_left)}</span>
        )}
      </div>
      {prescription.instructions && <p className="text-sm mt-1">{prescription.instructions}</p>}
      {stop && <div className="mt-2">{stop}</div>}
    </div>
  );
}

function ResultRow({ result }: { result: CheckResult }) {
  return (
    <div className="flex justify-between gap-2 text-sm">
      <span className="text-secondary font-thmanyah-medium">{CHECK_TYPE_LABELS[result.check_type]}</span>
      <span dir="ltr">{formatResultValue(result)}</span>
      <span className="text-xs">{formatDateTime(result.measured_at)}</span>
    </div>
  );
}

function CheckRow({ check }: { check: ScheduledCheck }) {
  return (
    <div className="flex justify-between gap-2 text-sm">
      <span className="text-secondary font-thmanyah-medium">{CHECK_TYPE_LABELS[check.check_type]}</span>
      <span className={check.is_overdue ? "text-red-600" : ""}>
        {check.is_overdue && "متأخر، "}
        {formatDate(check.due_date)}
      </span>
      <span className="flex items-center gap-1 text-xs">
        {check.repeat_every_days === null ? (
          "مرة واحدة"
        ) : (
          <>
            <Repeat size={13} />
            كل {formatDays(check.repeat_every_days)}
          </>
        )}
      </span>
    </div>
  );
}

export default function SummaryView() {
  const { patientId } = useParams<{ patientId: string }>();
  const summaryKey = `doctor/patients/${patientId}/summary/`;
  const summary = useApi(summaryKey, DoctorSummary, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    shouldRetryOnError: false,
  });
  const me = useApi("me/profile/", DoctorMe);

  if (summary.error) {
    return (
      <ErrorState error={summary.error}>
        <ButtonLink href="/doctor/patients">العودة إلى مرضاي</ButtonLink>
      </ErrorState>
    );
  }
  if (me.error) return <ErrorState error={me.error} retry={() => me.mutate()} />;
  if (!summary.data || !me.data) return <CardsSkeleton count={4} />;
  const data = summary.data;
  const myId = me.data.profile.id;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <PrescriptionForm patientId={data.patient.id} summaryKey={summaryKey} />
        <ResultForm patientId={data.patient.id} summaryKey={summaryKey} results={data.recent_results} />
        <CheckForm patientId={data.patient.id} summaryKey={summaryKey} />
        <UploadDocument
          action={(formData) => uploadPatientDocument(data.patient.id, formData)}
          keys={[summaryKey]}
          results={data.recent_results}
        />
      </div>
      <div className="grid lg:grid-cols-[1fr_400px] gap-4 items-start">
        <div className="space-y-4">
          <ProfileCard profile={data.patient}>
            <p className="flex items-center gap-2 text-sm mt-2">
              <CalendarClock size={15} />
              ينتهي وصولك في {formatDateTime(data.access_expires_at)}
            </p>
          </ProfileCard>
          <Section title="الأدوية الحالية">
            {data.active_prescriptions.length === 0 ? (
              <EmptyState text="لا توجد وصفات فعالة" Icon={Pill} />
            ) : (
              data.active_prescriptions.map((prescription) => (
                <PrescriptionCard
                  key={prescription.id}
                  prescription={prescription}
                  stop={
                    prescription.doctor.id === myId && (
                      <StopPrescription prescription={prescription} summaryKey={summaryKey} />
                    )
                  }
                />
              ))
            )}
          </Section>
          <Section title="آخر النتائج">
            {data.recent_results.length === 0 ? (
              <EmptyState text="لا توجد نتائج بعد" Icon={FileText} />
            ) : (
              <div className={`${card} space-y-2`}>
                {data.recent_results.map((result) => (
                  <ResultRow key={result.id} result={result} />
                ))}
              </div>
            )}
          </Section>
          <Section title="الفحوصات القادمة">
            {data.upcoming_checks.length === 0 ? (
              <EmptyState text="لا توجد فحوصات مجدولة" Icon={ClipboardList} />
            ) : (
              <div className={`${card} space-y-2`}>
                {data.upcoming_checks.map((check) => (
                  <CheckRow key={check.id} check={check} />
                ))}
              </div>
            )}
          </Section>
        </div>
        <Section title="السجل">
          {data.timeline.length === 0 ? (
            <EmptyState text="لا توجد سجلات بعد" />
          ) : (
            <TimelineList items={data.timeline} />
          )}
        </Section>
      </div>
    </div>
  );
}
