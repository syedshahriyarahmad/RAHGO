import { UserDashboard } from "@/components/user-dashboard";

export const metadata = {
  title: "My Profile | RAHGO",
  robots: { index: false, follow: false },
};

export default function StudentProfilePage() {
  return <UserDashboard initialTab="Profile" />;
}
