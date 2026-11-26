import { Inbox, LucideIcon } from "lucide-react";

type Props = {
  text: string;
  Icon?: LucideIcon;
};

export default function EmptyState({ text, Icon = Inbox }: Props) {
  return (
    <div className="border border-dashed rounded-2xl p-4 border-slate-300 flex flex-col items-center gap-2 text-center">
      <Icon size={22} className="text-primary-100" />
      <p className="text-sm">{text}</p>
    </div>
  );
}
