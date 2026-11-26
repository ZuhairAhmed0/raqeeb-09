import { Bell, Home, Library, ListChecks, MonitorActivity, Pill, User2, UserRoundGroup, UserRoundKey } from "lucide-react";
import { z } from "zod";
import { CheckType } from "./schemas";

export const PATIENT_NAV_LINKS = [
  { label: "الرئيسية", href: "/patient", Icon: Home },
  { label: "سجلي", href: "/patient/record", Icon: Library },
  { label: "علاجي", href: "/patient/medicines", Icon: Pill },
  { label: "الفحوصات", href: "/patient/checks", Icon: ListChecks },
  { label: "حسابي", href: "/patient/profile", Icon: User2 },
];

export const DOCTOR_LINKS = [
  { label: "لوحة التحكم", href: "/doctor", Icon: MonitorActivity },
  { label: "مرضاي", href: "/doctor/patients", Icon: UserRoundGroup },
  { label: "طلب وصول", href: "/doctor/request-access", Icon: UserRoundKey },
  { label: "الإشعارات", href: "/doctor/notifications", Icon: Bell },
  { label: "حسابي", href: "/doctor/profile", Icon: User2 },
];

export const ALLERGY_SUGGESTIONS = [
  "البنسلين",
  "الأسبرين",
  "السلفا",
  "المضادات الحيوية",
  "الفول السوداني",
  "البيض",
  "الحليب",
  "المأكولات البحرية",
  "اللاتكس",
  "الغبار",
];

export const CHRONIC_CONDITION_SUGGESTIONS = [
  "السكري النوع الأول",
  "السكري النوع الثاني",
  "ارتفاع ضغط الدم",
  "أمراض القلب",
  "الربو",
  "أمراض الكلى المزمنة",
  "قصور الغدة الدرقية",
  "فقر الدم المنجلي",
  "الصرع",
  "التهاب المفاصل",
];

export const DEFAULT_UNITS: Record<z.infer<typeof CheckType>, string> = {
  blood_pressure: "mmHg",
  blood_glucose: "mg/dL",
  hba1c: "%",
  creatinine: "mg/dL",
  weight: "kg",
  other: "",
};

export const DEMO_PASSWORD = "demo1234";

export const DEMO_ACCOUNTS = [
  { name: "آمنة محمد", role: "مريضة بلا سجل بعد", phone: "0911000001" },
  { name: "خديجة عبد الله", role: "مريضة لديها سجل وطلب وصول", phone: "0911000002" },
  { name: "إبراهيم الطيب", role: "مريض يتابع علاج السكري", phone: "0911000003" },
  { name: "د. عثمان الأمين", role: "طبيب باطنية", phone: "0922000001" },
  { name: "د. سارة حسن", role: "طبيبة غدد صماء وسكري", phone: "0922000002" },
];
