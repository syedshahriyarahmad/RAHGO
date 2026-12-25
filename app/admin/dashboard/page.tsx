import { redirect } from "next/navigation";

export const metadata = {
  title: "Admin Dashboard | RAHGO",
  robots: { index: false, follow: false },
};

export default function AdminDashboardPage() {
  redirect("/admin");
}
