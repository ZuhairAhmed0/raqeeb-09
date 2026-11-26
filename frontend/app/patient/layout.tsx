import { ReactNode } from "react";
import Nav from "./components/Nav";

export default function PatientLayout({ children }: { children: ReactNode }) {
  return (
    <div className="h-dvh max-w-sm mx-auto relative border-x">
      <main className="w-full h-full overflow-y-auto pb-20">{children}</main>
      <Nav />
    </div>
  );
}
