import { Cake, IdCard, MapPin, Mars, Ruler, Venus, Weight } from "lucide-react";
import { ReactNode } from "react";
import { BLOOD_GROUP_LABELS, SEX_LABELS } from "@/lib/format";
import { PatientProfile } from "@/lib/schemas";

type Props = {
  profile: PatientProfile;
  children?: ReactNode;
};

const chip = "flex items-center gap-1 text-xs px-2.5 py-1 bg-secondary/10 w-fit rounded-full text-secondary";

function ListRow({ label, items, alert = false }: { label: string; items: string[]; alert?: boolean }) {
  return (
    <div className="flex text-sm font-thmanyah-medium gap-2">
      <h4 className="shrink-0">{label}</h4>
      {items.length === 0 ? (
        <p className="text-secondary">لا يوجد</p>
      ) : (
        <div className={`flex gap-x-2 flex-wrap ${alert ? "text-red-600" : "text-secondary"}`}>
          {items.map((item, index) => (
            <span key={index}>{item}</span>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProfileCard({ profile, children }: Props) {
  const SexIcon = profile.sex === "female" ? Venus : Mars;
  return (
    <div className="bg-accent border border-primary-50 p-2 rounded-3xl">
      <h3 className="font-thmanyah-medium text-secondary mb-1">{profile.full_name}</h3>
      <div className="flex gap-2 flex-wrap font-thmanyah-medium mb-2">
        <span className={chip}>
          <SexIcon size={14} />
          {SEX_LABELS[profile.sex]}
        </span>
        <span className={chip}>
          <Cake size={14} />
          {profile.age} سنة
        </span>
        <span className={chip}>
          <Weight size={14} />
          {profile.weight_kg} كغ
        </span>
        <span className={chip}>
          <Ruler size={14} />
          {profile.height_cm} سم
        </span>
        <span className={chip}>
          <IdCard size={14} />
          {profile.national_id}
        </span>
        {profile.city && (
          <span className={chip}>
            <MapPin size={14} />
            {profile.city}
          </span>
        )}
      </div>
      <div className="space-y-1">
        <div className="flex text-sm font-thmanyah-medium gap-2">
          <h4>فصيلة الدم</h4>
          <p className="text-secondary" dir="ltr">
            {BLOOD_GROUP_LABELS[profile.blood_group]}
          </p>
        </div>
        <ListRow label="الحساسية" items={profile.allergies} alert />
        <ListRow label="الأمراض المزمنة" items={profile.chronic_conditions} />
      </div>
      {children}
    </div>
  );
}
