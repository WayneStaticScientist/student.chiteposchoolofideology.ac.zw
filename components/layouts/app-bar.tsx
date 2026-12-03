"use client";

import React, { useEffect, useState } from "react";
import { Menu, PanelLeftClose, PanelLeftOpen, User } from "lucide-react";

import CourseToolbarSearch from "@/components/layouts/course-toolbar-search";
import NotificationBell from "@/components/notifications/NotificationBell";
import { getStudentDashboard } from "@/services/api";

interface UserInfo {
  firstName: string;
  lastName: string;
}

interface EnrolledCourseBadge {
  _id: string;
  code: string;
  title: string;
}

export default function AppBar({
  setIsMobileSidebarOpen,
  isSidebarExpanded = true,
  onToggleSidebar,
}: {
  setIsMobileSidebarOpen: (state: boolean) => void;
  isSidebarExpanded?: boolean;
  onToggleSidebar?: () => void;
}) {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [enrolledCourses, setEnrolledCourses] = useState<EnrolledCourseBadge[]>([]);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await getStudentDashboard();
        setUser(res.user);
        setEnrolledCourses(res.enrolledCourses ?? []);
      } catch (err) {
        console.error(err);
      }
    };

    fetchUser();
  }, []);

  const displayName = user?.firstName?.trim() || "";
  const fullName = user ? `${user.firstName} ${user.lastName}`.trim() : "";

  return (
    <header className="z-20 flex h-20 flex-shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6 shadow-sm lg:px-10">
      <div className="flex items-center gap-4">
        <button
          type="button"
          className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 lg:hidden"
          onClick={() => setIsMobileSidebarOpen(true)}
          aria-label="Open menu"
        >
          <Menu size={24} />
        </button>
        {onToggleSidebar && (
          <button
            type="button"
            className="hidden rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 lg:inline-flex"
            onClick={onToggleSidebar}
            aria-label={isSidebarExpanded ? "Collapse sidebar" : "Expand sidebar"}
            title={isSidebarExpanded ? "Collapse sidebar" : "Expand sidebar"}
          >
            {isSidebarExpanded ? <PanelLeftClose size={22} /> : <PanelLeftOpen size={22} />}
          </button>
        )}
        <div className="hidden sm:block">
          <h1 className="text-lg font-bold leading-tight text-slate-800 md:text-xl">
            {displayName ? `Welcome back, ${displayName}` : "Welcome back"}
          </h1>
          {enrolledCourses.length > 0 && (
            <p className="mt-0.5 text-xs font-semibold text-primary">
              Enrolled:{" "}
              {enrolledCourses.map((c) => `${c.code} — ${c.title}`).join(", ")}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-4 md:gap-6">
        <CourseToolbarSearch />

        <NotificationBell />

        <div className="hidden h-8 w-px bg-slate-200 md:block" />

        <button type="button" className="flex items-center gap-3 transition-opacity hover:opacity-80">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-primary">
            <User size={20} />
          </div>
          {fullName && (
            <div className="hidden text-left md:block">
              <p className="text-sm font-semibold leading-tight text-slate-700">
                {fullName}
              </p>
            </div>
          )}
        </button>
      </div>
    </header>
  );
}
