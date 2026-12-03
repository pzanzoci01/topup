import type { Metadata } from "next";
import { AdminDashboard } from "@/components/AdminDashboard";

export const metadata: Metadata = {
  title: "Control — KM TopUp Nepal",
  description: "Session-protected order verification console.",
  robots: { index: false, follow: false },
};

export default function AdminControlPage() {
  return <AdminDashboard />;
}
