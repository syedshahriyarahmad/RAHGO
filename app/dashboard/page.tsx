import { UserDashboard } from "@/components/user-dashboard";

export const metadata = {
  title: "My Dashboard | RAHGO",
  robots: { index: false, follow: false },
};

export default function DashboardPage() {
  return <UserDashboard />;
}
