import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { z } from "zod";
import { todayInKhartoum, toKhartoumDateTime } from "./format";
import { BloodGroup, CheckType, DocumentType, Sex } from "./schemas";

export type ActionResult =
  | { ok: true; message?: string }
  | { ok: false; fieldErrors?: Record<string, string[] | undefined>; message?: string };

export function applyActionErrors<T extends FieldValues>(result: ActionResult, setError: UseFormSetError<T>) {
  if (result.ok) return;
  for (const [field, messages] of Object.entries(result.fieldErrors ?? {})) {
    if (messages?.length) setError(field as Path<T>, { message: messages[0] });
  }
  if (result.message) setError("root", { message: result.message });
}

const required = (message: string) => z.string().trim().min(1, message);
const filled = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema);
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" || value === undefined ? null : value), schema.nullable());
const wholeNumber = (message: string, min: number, max: number, rangeMessage: string) =>
  filled(z.coerce.number({ error: message }).int(rangeMessage).min(min, rangeMessage).max(max, rangeMessage));
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "أدخل وقتا صحيحا");
const isoDate = (message: string) => z.iso.date({ error: message });
const phone = required("أدخل رقم الهاتف").regex(/^\+?[\d\s-]+$/, "أدخل رقم هاتف صحيحا");
const password = z.string().min(8, "كلمة المرور يجب أن تتكون من 8 أحرف على الأقل");

export const LoginSchema = z.object({
  identifier: required("أدخل رقم الهاتف أو الرقم الوطني"),
  password: z.string().min(1, "أدخل كلمة المرور"),
});

export const PatientProfileSchema = z.object({
  full_name: required("أدخل الاسم الكامل").max(120, "الاسم طويل جدا"),
  national_id: required("أدخل الرقم الوطني").regex(/^[\d\s-]+$/, "الرقم الوطني يجب أن يتكون من أرقام فقط"),
  date_of_birth: isoDate("أدخل تاريخ الميلاد").refine(
    (value) => value <= todayInKhartoum(),
    "تاريخ الميلاد لا يمكن أن يكون في المستقبل",
  ),
  sex: z.enum(Sex.options, { error: "اختر الجنس" }),
  blood_group: z.enum(BloodGroup.options, { error: "اختر فصيلة الدم" }),
  weight_kg: filled(z.coerce.number({ error: "أدخل الوزن" }).min(1, "أدخل وزنا صحيحا").max(400, "أدخل وزنا صحيحا")),
  height_cm: wholeNumber("أدخل الطول", 30, 250, "أدخل الطول بالسنتيمتر من 30 إلى 250"),
  allergies: z.array(z.string().trim().min(1).max(80, "النص طويل جدا")),
  chronic_conditions: z.array(z.string().trim().min(1).max(80, "النص طويل جدا")),
  city: z.string().trim().max(80, "اسم المدينة طويل جدا"),
});

export const PatientRegisterSchema = PatientProfileSchema.extend({ phone, password });

export const DoctorProfileSchema = z.object({
  full_name: required("أدخل الاسم الكامل").max(120, "الاسم طويل جدا"),
  specialty: required("أدخل التخصص").max(80, "التخصص طويل جدا"),
  hospital: required("أدخل المستشفى").max(120, "اسم المستشفى طويل جدا"),
});

export const DoctorRegisterSchema = DoctorProfileSchema.extend({ phone, password });

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const UPLOAD_TYPES = ["image/jpeg", "image/png", "application/pdf"];

export const UploadDocumentSchema = z.object({
  file: z
    .instanceof(File, { error: "اختر ملف المستند" })
    .refine((file) => UPLOAD_TYPES.includes(file.type), "يسمح فقط بملفات JPG أو PNG أو PDF")
    .refine((file) => file.size <= MAX_UPLOAD_BYTES, "يجب ألا يتجاوز حجم الملف 5 ميغابايت"),
  title: required("أدخل عنوان المستند").max(120, "العنوان طويل جدا"),
  document_type: z.enum(DocumentType.options, { error: "اختر نوع المستند" }),
  document_date: z
    .union([z.literal(""), isoDate("أدخل تاريخا صحيحا")])
    .refine((value) => value <= todayInKhartoum(), "تاريخ المستند لا يمكن أن يكون في المستقبل"),
  linked_result: optional(z.coerce.number({ error: "اختر نتيجة صحيحة" })),
});

export const RequestAccessSchema = z.object({
  identifier: required("أدخل الرقم الوطني أو رقم الهاتف").max(20, "الرقم طويل جدا"),
  days: wholeNumber("أدخل عدد الأيام", 1, 90, "المدة من 1 إلى 90 يوما"),
});

const DAY_MS = 24 * 60 * 60 * 1000;

export const PrescriptionSchema = z
  .object({
    medicine_name: required("أدخل اسم الدواء").max(120, "الاسم طويل جدا"),
    strength: required("أدخل التركيز").max(40, "التركيز طويل جدا"),
    units_per_dose: wholeNumber("أدخل عدد الوحدات", 1, 100, "أدخل عددا صحيحا من 1 إلى 100"),
    times_of_day: z
      .array(z.object({ time }))
      .min(1, "أضف وقتا واحدا على الأقل")
      .max(6, "6 أوقات في اليوم كحد أقصى")
      .refine((items) => new Set(items.map((item) => item.time)).size === items.length, "لا تكرر نفس الوقت"),
    start_date: isoDate("أدخل تاريخ البداية"),
    end_date: isoDate("أدخل تاريخ النهاية"),
    total_quantity: wholeNumber("أدخل الكمية الكلية", 1, 10000, "أدخل عددا صحيحا"),
    instructions: z.string().trim(),
  })
  .refine((values) => values.end_date >= values.start_date, {
    path: ["end_date"],
    message: "تاريخ النهاية قبل تاريخ البداية",
  })
  .refine((values) => (Date.parse(values.end_date) - Date.parse(values.start_date)) / DAY_MS + 1 <= 90, {
    path: ["end_date"],
    message: "مدة الوصفة لا تتجاوز 90 يوما",
  });

export const StopPrescriptionSchema = z.object({
  reason: required("أدخل سبب الإيقاف"),
});

export const ResultSchema = z
  .object({
    check_type: z.enum(CheckType.options, { error: "اختر نوع الفحص" }),
    value: filled(z.coerce.number({ error: "أدخل القيمة" })),
    value_secondary: optional(z.coerce.number({ error: "أدخل قيمة صحيحة" })),
    unit: required("أدخل الوحدة").max(20, "الوحدة طويلة جدا"),
    measured_at: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "أدخل تاريخ ووقت القياس")
      .refine((value) => Date.parse(toKhartoumDateTime(value)) <= Date.now(), "لا يمكن أن يكون وقت القياس في المستقبل"),
    notes: z.string().trim(),
    corrects: optional(z.coerce.number({ error: "اختر نتيجة صحيحة" })),
  })
  .refine((values) => values.check_type !== "blood_pressure" || values.value_secondary !== null, {
    path: ["value_secondary"],
    message: "أدخل قيمة الضغط الانبساطي",
  })
  .refine((values) => values.check_type === "blood_pressure" || values.value_secondary === null, {
    path: ["value_secondary"],
    message: "هذا النوع من الفحوصات لا يقبل قيمة ثانية",
  });

export const CheckSchema = z
  .object({
    check_type: z.enum(CheckType.options, { error: "اختر نوع الفحص" }),
    due_date: isoDate("أدخل موعد الفحص").refine(
      (value) => value >= todayInKhartoum(),
      "لا يمكن أن يكون موعد الفحص في الماضي",
    ),
    repeat: z.enum(["once", "repeat"]),
    repeat_every_days: optional(
      z.coerce.number({ error: "أدخل عدد الأيام" }).int("أدخل عددا صحيحا").min(1, "من 1 إلى 365 يوما").max(365, "من 1 إلى 365 يوما"),
    ),
  })
  .refine((values) => values.repeat === "once" || values.repeat_every_days !== null, {
    path: ["repeat_every_days"],
    message: "أدخل عدد الأيام بين كل فحص والذي يليه",
  });
