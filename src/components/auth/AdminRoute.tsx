import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Loader2, ShieldOff } from "lucide-react";
import { ProtectedRoute } from "./ProtectedRoute";
import { useIsAdmin } from "@/hooks/useIsAdmin";

/** Signed-in admins only. Others see a plain "no access" page (no redirect loop). */
export function AdminRoute({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute>
      <AdminGate>{children}</AdminGate>
    </ProtectedRoute>
  );
}

function AdminGate({ children }: { children: ReactNode }) {
  const { isAdmin, loading } = useIsAdmin();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] w-full items-center justify-center" aria-busy="true">
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-label="Checking access" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-3 px-4 text-center">
        <ShieldOff className="h-10 w-10 text-muted-foreground" />
        <h1 className="text-xl font-semibold">Admins only</h1>
        <p className="max-w-sm text-sm text-muted-foreground">This page is for reviewing community submissions.</p>
        <Link to="/" className="text-sm font-medium text-primary hover:underline">
          Back to home
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}

export default AdminRoute;
