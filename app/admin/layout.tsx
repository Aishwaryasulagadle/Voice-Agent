"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import AdminSidebar from "@/app/components/AdminSidebar";
import { Loader2 } from "lucide-react";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const isLoginRoute = pathname === "/admin/login";

  const [user, setUser] = useState<{ name: string; email: string; role: string } | null>(null);
  const [checking, setChecking] = useState(!isLoginRoute);

  useEffect(() => {
    if (isLoginRoute) {
      setChecking(false);
      return;
    }

    let active = true;
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (!data.user) {
          router.replace("/admin/login");
          return;
        }
        if (data.user.role !== "admin") {
          router.replace("/executive");
          return;
        }
        setUser(data.user);
        setChecking(false);
      })
      .catch(() => {
        if (active) router.replace("/admin/login");
      });

    return () => {
      active = false;
    };
  }, [isLoginRoute, router]);

  if (isLoginRoute) {
    return <>{children}</>;
  }

  if (checking || !user) {
    return (
      <div className="min-h-screen bg-black text-blue-100 flex items-center justify-center gap-3">
        <Loader2 className="w-5 h-5 animate-spin text-blue-400" />
        <span className="text-sm font-medium">Opening Admin Login...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-blue-50 bg-grid-pattern flex flex-col lg:flex-row">
      <AdminSidebar user={user} />
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-x-hidden">
        <div className="max-w-7xl mx-auto">{children}</div>
      </main>
    </div>
  );
}
