import { HeartPulse } from "lucide-react";
import { Suspense } from "react";
import ActiveSidebarLinks, { SidebarLinks } from "./SidebarLinks";

export default function Sidebar() {
  return (
    <aside className="bg-primary-100 px-2 row-span-2">
      <h1 className="text-accent font-thmanyah-bold text-xl flex items-center gap-2 py-3 mb-3">
        <HeartPulse size={26} />
        رقيب
      </h1>
      <Suspense fallback={<SidebarLinks pathname="" />}>
        <ActiveSidebarLinks />
      </Suspense>
    </aside>
  );
}
