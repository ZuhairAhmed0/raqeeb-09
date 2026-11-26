import type {
  AccessAction,
  AccessStatus,
  BloodGroup,
  CheckResult,
  CheckType,
  DocumentType,
  DoseStatus,
  Role,
  Sex,
} from "./schemas";
import type { z } from "zod";

const TIME_ZONE = "Africa/Khartoum";
const LOCALE = "ar-SD-u-nu-latn";

export function toLatinDigits(value: string) {
  return value
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0));
}

const dayFormat = new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, day: "numeric", month: "long", year: "numeric" });
const weekdayFormat = new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, weekday: "long", day: "numeric", month: "long" });
const timeFormat = new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const keyFormat = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE });

export function formatDate(value: string) {
  return dayFormat.format(new Date(value));
}

export function formatWeekday(value: string) {
  return weekdayFormat.format(new Date(value));
}

export function formatTime(value: string) {
  return timeFormat.format(new Date(value));
}

export function formatDateTime(value: string) {
  return `${formatDate(value)}، ${formatTime(value)}`;
}

export function khartoumDate(value: string | Date) {
  return keyFormat.format(new Date(value));
}

const localDateTimeFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

export function nowInKhartoumLocal() {
  return localDateTimeFormat.format(new Date()).replace(" ", "T");
}

export function todayInKhartoum() {
  return khartoumDate(new Date());
}

export function toKhartoumDateTime(localValue: string) {
  return `${localValue}:00+02:00`;
}

export function formatResultValue(result: Pick<CheckResult, "value" | "value_secondary" | "unit">) {
  const value = result.value_secondary === null ? `${result.value}` : `${result.value}/${result.value_secondary}`;
  return `${value} ${result.unit}`.trim();
}

type Labels<T extends z.ZodEnum> = Record<z.infer<T>, string>;

export const CHECK_TYPE_LABELS: Labels<typeof CheckType> = {
  blood_pressure: "ضغط الدم",
  blood_glucose: "سكر الدم",
  hba1c: "السكر التراكمي",
  creatinine: "الكرياتينين",
  weight: "الوزن",
  other: "أخرى",
};

export const DOCUMENT_TYPE_LABELS: Labels<typeof DocumentType> = {
  lab_result: "نتيجة مختبر",
  prescription: "وصفة طبية",
  report: "تقرير طبي",
  imaging: "صورة أشعة",
  other: "أخرى",
};

export const BLOOD_GROUP_LABELS: Labels<typeof BloodGroup> = {
  "A+": "A+",
  "A-": "A-",
  "B+": "B+",
  "B-": "B-",
  "AB+": "AB+",
  "AB-": "AB-",
  "O+": "O+",
  "O-": "O-",
  unknown: "غير معروف",
};

export const SEX_LABELS: Labels<typeof Sex> = {
  male: "ذكر",
  female: "أنثى",
};

export const ACCESS_STATUS_LABELS: Labels<typeof AccessStatus> = {
  pending: "قيد الانتظار",
  approved: "نشط",
  rejected: "مرفوض",
  revoked: "ملغى",
  expired: "منتهي",
};

export const DOSE_STATUS_LABELS: Labels<typeof DoseStatus> = {
  upcoming: "قادمة",
  due: "مستحقة الآن",
  taken: "أخذت",
  missed: "فاتت",
};

export const ACCESS_ACTION_LABELS: Labels<typeof AccessAction> = {
  viewed: "عرض السجل",
  added_result: "أضاف نتيجة فحص",
  added_prescription: "أضاف وصفة",
  uploaded: "رفع مستندا",
  scheduled_check: "حدد موعد فحص",
};

export const AUTHOR_ROLE_LABELS: Labels<typeof Role> = {
  patient: "مريض",
  doctor: "طبيب",
};

export function formatDays(count: number) {
  if (count === 1) return "يوم واحد";
  if (count === 2) return "يومين";
  if (count >= 3 && count <= 10) return `${count} أيام`;
  return `${count} يوما`;
}
