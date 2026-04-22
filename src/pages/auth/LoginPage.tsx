import { useAuth } from "@/providers/AuthProvider";
import { LoginForm } from "@/components/auth/LoginForm";
import { Navigate } from "react-router-dom";

export default function LoginPage() {
  const { signInWithEmail, isLoading, error, user, isSuperAdmin, role } = useAuth();

  if (user) {
    const redirectPath = isSuperAdmin
      ? "/super-admin/dashboard"
      : role === "doctor"
      ? "/doctor/dashboard"
      : "/clinic-admin/dashboard";
    return <Navigate to={redirectPath} replace />;
  }

  return <LoginForm onSubmit={signInWithEmail} isLoading={isLoading} error={error} />;
}
