import { CalendarClock, ExternalLink, FileText, Pill, PencilLine, ShieldAlert } from "lucide-react";
import {
  AUTHOR_ROLE_LABELS,
  CHECK_TYPE_LABELS,
  DOCUMENT_TYPE_LABELS,
  formatDate,
  formatResultValue,
  formatTime,
  khartoumDate,
} from "@/lib/format";
import { TimelineItem } from "@/lib/schemas";

type Props = {
  items: TimelineItem[];
};

const chip = "text-xs px-2.5 py-1 rounded-full w-fit";
const row = "flex text-sm items-center gap-2";

function groupByDay(items: TimelineItem[]) {
  const groups = new Map<string, TimelineItem[]>();
  for (const item of items) {
    const day = khartoumDate(item.created_at);
    groups.set(day, [...(groups.get(day) ?? []), item]);
  }
  return [...groups.entries()];
}

function ItemBody({ item }: { item: TimelineItem }) {
  if (item.kind === "result") {
    return (
      <>
        <label className="text-xs">نتيجة فحص</label>
        <h6 className="font-thmanyah-medium text-secondary">{CHECK_TYPE_LABELS[item.check_type]}</h6>
        <p className={row}>
          <FileText size={15} />
          <span className="text-secondary" dir="ltr">
            {formatResultValue(item)}
          </span>
        </p>
        <p className={row}>
          <CalendarClock size={15} />
          <span>
            {formatDate(item.measured_at)} {formatTime(item.measured_at)}
          </span>
        </p>
        {item.notes && <p className="text-sm">{item.notes}</p>}
        {item.corrects !== null && (
          <p className={`${chip} bg-amber-50 text-amber-700 mt-1`}>تصحيح لنتيجة سابقة</p>
        )}
      </>
    );
  }
  if (item.kind === "prescription") {
    return (
      <>
        <label className="text-xs">وصفة</label>
        <div className="flex justify-between items-center">
          <h6 className="font-thmanyah-medium text-secondary">
            {item.medicine_name} <span dir="ltr">{item.strength}</span>
          </h6>
          {item.status === "stopped" && <span className={`${chip} bg-red-50 text-red-600`}>موقوفة</span>}
        </div>
        <p className={row}>
          <Pill size={15} />
          <span>
            {item.units_per_dose} وحدة عند {item.times_of_day.join("، ")}
          </span>
        </p>
        <p className={row}>
          <CalendarClock size={15} />
          <span>
            من {formatDate(item.start_date)} إلى {formatDate(item.end_date)}
          </span>
        </p>
        {item.instructions && <p className="text-sm">{item.instructions}</p>}
        {item.stop_reason && <p className="text-sm text-red-600">سبب الإيقاف: {item.stop_reason}</p>}
      </>
    );
  }
  return (
    <>
      <label className="text-xs">مستند</label>
      <div className="flex justify-between items-center gap-2">
        <h6 className="font-thmanyah-medium text-secondary">{item.title}</h6>
        {!item.verified && (
          <span className={`${chip} bg-amber-50 text-amber-700 flex items-center gap-1 shrink-0`}>
            <ShieldAlert size={13} />
            رفع غير موثق
          </span>
        )}
      </div>
      <p className={row}>
        <FileText size={15} />
        <span>
          {DOCUMENT_TYPE_LABELS[item.document_type]}
          {item.document_date && ` بتاريخ ${formatDate(item.document_date)}`}
        </span>
      </p>
      <a
        href={item.file_url}
        target="_blank"
        rel="noreferrer"
        className="flex text-sm items-center gap-1 text-primary-100 underline w-fit"
      >
        <ExternalLink size={15} />
        فتح الملف
      </a>
    </>
  );
}

export default function TimelineList({ items }: Props) {
  return (
    <div className="space-y-3 pr-4 relative z-0 before:w-0.5 before:h-full before:bg-primary-50 before:absolute before:right-1.75">
      {groupByDay(items).map(([day, dayItems]) => (
        <div key={day}>
          <h5 className="text-xs font-thmanyah-bold mb-1 relative before:size-2.5 before:bg-primary-200 before:rounded-full before:absolute before:top-1/2 before:-translate-y-1/2 before:-right-3.25">
            {formatDate(day)}
          </h5>
          <div className="space-y-2">
            {dayItems.map((item) => (
              <div key={`${item.kind}-${item.id}`} className="border border-border bg-white rounded-2xl p-2 space-y-0.5">
                <ItemBody item={item} />
                <p className={row}>
                  <PencilLine size={15} />
                  <span className="text-secondary">
                    {item.added_by_name} ({AUTHOR_ROLE_LABELS[item.author_role]})
                  </span>
                </p>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
