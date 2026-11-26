import { ReactNode } from "react";
import DoctorName from "./components/DoctorName";
import Sidebar from "./components/Sidebar";

export default function DoctorLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-[248px_1fr] grid-rows-[48px_1fr] h-full w-full">
      <Sidebar />
      <header className="bg-white border-b border-accent flex items-center px-3 justify-between">
        <h2 className="text-lg font-thmanyah-bold">لوحة الطبيب</h2>
        <DoctorName />
      </header>
      <main className="h-full w-full overflow-auto p-3">{children}</main>
    </div>
  );
}
