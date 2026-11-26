import { twMerge } from "tailwind-merge";

type Props = {
  count?: number;
  className?: string;
};

export default function CardsSkeleton({ count = 3, className }: Props) {
  return (
    <div className={twMerge("space-y-2", className)} aria-busy="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="border rounded-2xl p-2 bg-white border-slate-200 animate-pulse">
          <div className="h-4 w-1/3 bg-slate-200 rounded-full mb-3" />
          <div className="h-3 w-2/3 bg-slate-100 rounded-full mb-2" />
          <div className="h-3 w-1/2 bg-slate-100 rounded-full" />
        </div>
      ))}
    </div>
  );
}
