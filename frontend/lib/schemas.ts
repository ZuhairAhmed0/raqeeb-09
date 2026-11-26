import { z } from "zod";

const date = z.iso.date();
const dateTime = z.iso.datetime({ offset: true });

export const Role = z.enum(["patient", "doctor"]);
export const Sex = z.enum(["male", "female"]);
export const BloodGroup = z.enum(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "unknown"]);
export const CheckType = z.enum(["blood_pressure", "blood_glucose", "hba1c", "creatinine", "weight", "other"]);
export const DocumentType = z.enum(["lab_result", "prescription", "report", "imaging", "other"]);
export const AccessStatus = z.enum(["pending", "approved", "rejected", "revoked", "expired"]);
export const DoseStatus = z.enum(["upcoming", "due", "taken", "missed"]);
export const AccessAction = z.enum(["viewed", "added_result", "added_prescription", "uploaded", "scheduled_check"]);
export const NotificationType = z.enum(["access_requested", "access_approved", "prescription_added", "check_scheduled"]);

export const DoctorProfile = z.object({
  id: z.number(),
  full_name: z.string(),
  specialty: z.string(),
  hospital: z.string(),
  verified: z.boolean(),
});
export type DoctorProfile = z.infer<typeof DoctorProfile>;

export const DoctorBrief = DoctorProfile;
export type DoctorBrief = z.infer<typeof DoctorBrief>;

export const PatientProfile = z.object({
  id: z.number(),
  full_name: z.string(),
  national_id: z.string(),
  date_of_birth: date,
  age: z.number(),
  sex: Sex,
  blood_group: BloodGroup,
  weight_kg: z.number(),
  height_cm: z.number(),
  allergies: z.array(z.string()),
  chronic_conditions: z.array(z.string()),
  city: z.string(),
});
export type PatientProfile = z.infer<typeof PatientProfile>;

export const AuthResponse = z.object({
  token: z.string(),
  role: Role,
});
export type AuthResponse = z.infer<typeof AuthResponse>;

export const PatientMe = z.object({ role: z.literal("patient"), phone: z.string(), profile: PatientProfile });
export type PatientMe = z.infer<typeof PatientMe>;

export const DoctorMe = z.object({ role: z.literal("doctor"), phone: z.string(), profile: DoctorProfile });
export type DoctorMe = z.infer<typeof DoctorMe>;

export const MeProfile = z.discriminatedUnion("role", [PatientMe, DoctorMe]);
export type MeProfile = z.infer<typeof MeProfile>;

export const AccessRequest = z.object({
  id: z.number(),
  doctor: DoctorBrief,
  requested_days: z.number(),
  status: AccessStatus,
  created_at: dateTime,
  decided_at: dateTime.nullable(),
  expires_at: dateTime.nullable(),
  revoked_at: dateTime.nullable(),
});
export type AccessRequest = z.infer<typeof AccessRequest>;


export const Prescription = z.object({
  id: z.number(),
  medicine_name: z.string(),
  strength: z.string(),
  units_per_dose: z.number(),
  times_of_day: z.array(z.string()),
  start_date: date,
  end_date: date,
  total_quantity: z.number(),
  instructions: z.string(),
  status: z.enum(["active", "stopped"]),
  stopped_at: dateTime.nullable(),
  stop_reason: z.string(),
  doctor: DoctorBrief,
  added_by_name: z.string(),
  author_role: Role,
  created_at: dateTime,
  taken_count: z.number(),
  due_count: z.number(),
  percent_taken: z.number().nullable(),
  remaining_quantity: z.number(),
  days_left: z.number(),
  running_out: z.boolean(),
});
export type Prescription = z.infer<typeof Prescription>;

export const Prescriptions = z.array(Prescription);

export const Dose = z.object({
  id: z.number(),
  prescription_id: z.number(),
  medicine_name: z.string(),
  strength: z.string(),
  units_per_dose: z.number(),
  scheduled_at: dateTime,
  status: DoseStatus,
  marked_at: dateTime.nullable(),
});
export type Dose = z.infer<typeof Dose>;

export const CheckResult = z.object({
  id: z.number(),
  check_type: CheckType,
  value: z.number(),
  value_secondary: z.number().nullable(),
  unit: z.string(),
  measured_at: dateTime,
  notes: z.string(),
  corrects: z.number().nullable(),
  added_by_name: z.string(),
  author_role: Role,
  created_at: dateTime,
});
export type CheckResult = z.infer<typeof CheckResult>;

export const Document = z.object({
  id: z.number(),
  title: z.string(),
  document_type: DocumentType,
  document_date: date.nullable(),
  file_url: z.string(),
  linked_result: z.number().nullable(),
  verified: z.boolean(),
  added_by_name: z.string(),
  author_role: Role,
  created_at: dateTime,
});
export type Document = z.infer<typeof Document>;

export const ScheduledCheck = z.object({
  id: z.number(),
  check_type: CheckType,
  due_date: date,
  repeat_every_days: z.number().nullable(),
  status: z.enum(["upcoming", "done"]),
  is_overdue: z.boolean(),
  completed_at: dateTime.nullable(),
  linked_result: z.number().nullable(),
  doctor: DoctorBrief,
});
export type ScheduledCheck = z.infer<typeof ScheduledCheck>;

export const ScheduledChecks = z.array(ScheduledCheck);

export const TimelineItem = z.discriminatedUnion("kind", [
  CheckResult.extend({ kind: z.literal("result") }),
  Prescription.extend({ kind: z.literal("prescription") }),
  Document.extend({ kind: z.literal("document") }),
]);
export type TimelineItem = z.infer<typeof TimelineItem>;

export const Timeline = z.array(TimelineItem);

export const Notification = z.object({
  id: z.number(),
  notification_type: NotificationType,
  title: z.string(),
  body: z.string(),
  link: z.string(),
  created_at: dateTime,
  read_at: dateTime.nullable(),
});
export type Notification = z.infer<typeof Notification>;

export const NotificationFeed = z.object({
  unread_count: z.number(),
  results: z.array(Notification),
});
export type NotificationFeed = z.infer<typeof NotificationFeed>;

export const RunningOut = z.object({
  prescription_id: z.number(),
  medicine_name: z.string(),
  strength: z.string(),
  remaining_quantity: z.number(),
  days_left: z.number(),
});
export type RunningOut = z.infer<typeof RunningOut>;

export const Today = z.object({
  now: dateTime,
  due_now: z.array(Dose),
  today_doses: z.array(Dose),
  checks_due: z.array(ScheduledCheck),
  running_out: z.array(RunningOut),
  unread_count: z.number(),
});
export type Today = z.infer<typeof Today>;

export const AccessLists = z.object({
  pending: z.array(AccessRequest),
  active: z.array(AccessRequest),
  past: z.array(AccessRequest),
});
export type AccessLists = z.infer<typeof AccessLists>;

export const AccessLogEntry = z.object({
  id: z.number(),
  doctor: DoctorBrief,
  action: AccessAction,
  created_at: dateTime,
});
export type AccessLogEntry = z.infer<typeof AccessLogEntry>;

export const AccessLog = z.array(AccessLogEntry);

export const DoctorPatientRow = z.object({
  patient: z.object({
    id: z.number(),
    full_name: z.string(),
    age: z.number(),
    sex: Sex,
  }),
  access_id: z.number(),
  expires_at: dateTime,
});
export type DoctorPatientRow = z.infer<typeof DoctorPatientRow>;

export const DoctorPatients = z.array(DoctorPatientRow);

export const DoctorSummary = z.object({
  patient: PatientProfile,
  access_expires_at: dateTime,
  active_prescriptions: z.array(Prescription),
  recent_results: z.array(CheckResult),
  upcoming_checks: z.array(ScheduledCheck),
  timeline: Timeline,
});
export type DoctorSummary = z.infer<typeof DoctorSummary>;

export const CheckDoneResponse = z.object({
  done: ScheduledCheck,
  next: ScheduledCheck.nullable(),
});
export type CheckDoneResponse = z.infer<typeof CheckDoneResponse>;

export const AccessRequestReply = z.object({
  detail: z.string(),
});
export type AccessRequestReply = z.infer<typeof AccessRequestReply>;
