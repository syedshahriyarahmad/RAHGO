import { UserDashboard } from "@/components/user-dashboard";

export const metadata = {
  title: "Universities | RAHGO Student Workspace",
  robots: { index: false, follow: false },
};

export default function StudentUniversitiesPage() {
  return <UserDashboard initialTab="Universities" />;
}
