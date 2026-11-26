"use client";

import { Hospital, ShieldCheck, Stethoscope } from "lucide-react";
import { ReactNode } from "react";
import ActionButton from "@/components/ActionButton";
import CardsSkeleton from "@/components/CardsSkeleton";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import { ACCESS_STATUS_LABELS, formatDateTime, formatDays } from "@/lib/format";
import { AccessLists, AccessRequest } from "@/lib/schemas";
import { useApi } from "@/lib/swr";
import { decideAccess } from "../actions";

const keys = ["patient/access/"];
const chip = "text-xs px-2.5 py-1 rounded-full w-fit shrink-0";
const row = "flex text-sm items-center gap-2";

function RequestCard({ request, children }: { request: AccessRequest; children: ReactNode }) {
  const { doctor } = request;
  return (
    <div className="border rounded-2xl p-2 bg-white border-slate-200 space-y-1">
      <div className="flex justify-between items-center gap-2">
        <h5 className="font-thmanyah-medium text-secondary">{doctor.full_name}</h5>
        {!doctor.verified && <span className={`${chip} bg-amber-50 text-amber-700`}>غير موثق</span>}
      </div>
      <p className={row}>
        <Stethoscope size={15} />
        {doctor.specialty}
      </p>
      <p className={row}>
        <Hospital size={15} />
        {doctor.hospital}
      </p>
      {children}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <h4 className="text-xs font-thmanyah-bold">{title}</h4>
      {children}
    </div>
  );
}

export default function AccessView() {
  const { data, error, mutate } = useApi("patient/access/", AccessLists);
  if (error) return <ErrorState error={error} retry={() => mutate()} />;
  if (!data) return <CardsSkeleton />;
  if (data.pending.length + data.active.length + data.past.length === 0) {
    return <EmptyState text="لم يطلب أي طبيب الوصول إلى سجلك بعد" Icon={ShieldCheck} />;
  }

  return (
    <div className="space-y-4">
      {data.pending.length > 0 && (
        <Section title="طلبات جديدة">
          {data.pending.map((request) => (
            <RequestCard key={request.id} request={request}>
              <p className="text-sm text-secondary">يطلب الوصول إلى سجلك لمدة {formatDays(request.requested_days)}</p>
              <div className="flex gap-2 pt-1">
                <ActionButton
                  variant="primary"
                  className="flex-1"
                  action={() => decideAccess(request.id, "approve")}
                  keys={keys}
                >
                  موافقة
                </ActionButton>
                <ActionButton
                  variant="dangerSoft"
                  className="flex-1"
                  action={() => decideAccess(request.id, "reject")}
                  keys={keys}
                >
                  رفض
                </ActionButton>
              </div>
            </RequestCard>
          ))}
        </Section>
      )}
      {data.active.length > 0 && (
        <Section title="وصول نشط">
          {data.active.map((request) => (
            <RequestCard key={request.id} request={request}>
              {request.expires_at && (
                <p className="text-sm text-secondary">ينتهي في {formatDateTime(request.expires_at)}</p>
              )}
              <ActionButton
                variant="danger"
                className="pt-1"
                confirm={`إلغاء وصول ${request.doctor.full_name}؟`}
                action={() => decideAccess(request.id, "revoke")}
                keys={keys}
              >
                إلغاء الوصول
              </ActionButton>
            </RequestCard>
          ))}
        </Section>
      )}
      {data.past.length > 0 && (
        <Section title="طلبات سابقة">
          {data.past.map((request) => (
            <RequestCard key={request.id} request={request}>
              <span className={`${chip} block bg-secondary/10 text-secondary`}>
                {ACCESS_STATUS_LABELS[request.status]}
              </span>
            </RequestCard>
          ))}
        </Section>
      )}
    </div>
  );
}
