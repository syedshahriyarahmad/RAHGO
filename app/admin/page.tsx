import { AdminWorkspace } from "@/components/admin-workspace";

export const metadata = {
  title: "Administration | RAHGO",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminWorkspace />;
}
