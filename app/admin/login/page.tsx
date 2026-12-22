import { AdminLoginForm } from "@/components/admin-login-form";

export const metadata = {
  title: "Administrator Login | RAHGO",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return (
    <main className="rahgo-admin-login-page">
      <a className="rahgo-admin-back" href="/">← Back to RAHGO</a>
      <AdminLoginForm />
      <footer>RAHGO secure administration · Authorized personnel only</footer>
    </main>
  );
}
