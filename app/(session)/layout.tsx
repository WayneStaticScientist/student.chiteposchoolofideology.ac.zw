"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import AppBar from "@/components/layouts/app-bar";
import SideBar from "@/components/layouts/side-bar";
import PushPermissionBanner from "@/components/notifications/PushPermissionBanner";
import { getAuthMe } from "@/services/api";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(true);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const router = useRouter();

  useEffect(() => {
    let active = true;
    const verify = async () => {
      try {
        await getAuthMe();
        if (active) setCheckingAuth(false);
      } catch {
        if (typeof document !== "undefined") {
          document.cookie =
            "accessToken=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
          document.cookie =
            "refreshToken=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
        }
        router.replace("/login");
      }
    };
    void verify();
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("chitepo_student_sidebar_expanded");
      if (saved === "false") setIsSidebarExpanded(false);
    } catch {
      /* ignore storage errors */
    }
  }, []);

  const handleSetSidebarExpanded = (next: boolean) => {
    setIsSidebarExpanded(next);
    try {
      window.localStorage.setItem("chitepo_student_sidebar_expanded", String(next));
    } catch {
      /* ignore storage errors */
    }
  };
  const pathname = usePathname();
  const isQuizAttempt = /\/courses\/[^/]+\/quiz\/[^/]+$/.test(pathname ?? "");
  const isLiveRoom = /\/courses\/[^/]+\/live\/[^/]+$/.test(pathname ?? "");
  const isImmersive = isQuizAttempt || isLiveRoom;

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full bg-slate-50 overflow-hidden font-sans text-slate-800">
      {/* --- MOBILE SIDEBAR OVERLAY --- */}
      {isMobileSidebarOpen && (
        <div
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              setIsMobileSidebarOpen(false);
            }
          }}
          className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setIsMobileSidebarOpen(false)}
        />
      )}

      {!isImmersive && (
        <SideBar
          isMobileSidebarOpen={isMobileSidebarOpen}
          isSidebarExpanded={isSidebarExpanded}
          setIsMobileSidebarOpen={setIsMobileSidebarOpen}
          setIsSidebarExpanded={handleSetSidebarExpanded}
        />
      )}
      <main className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        {!isImmersive && (
          <div className="print:hidden">
            <AppBar
              isSidebarExpanded={isSidebarExpanded}
              onToggleSidebar={() => handleSetSidebarExpanded(!isSidebarExpanded)}
              setIsMobileSidebarOpen={setIsMobileSidebarOpen}
            />
            <PushPermissionBanner />
          </div>
        )}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {children}
        </div>
      </main>

    </div>
  );
}
