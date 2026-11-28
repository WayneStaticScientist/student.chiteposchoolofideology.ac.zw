"use client";

import { useCallback, useEffect, useRef } from "react";

import { sendLiveAttendanceHeartbeat } from "@/services/api";

const FLUSH_INTERVAL_SECONDS = 15;
const MAX_CHUNK_SECONDS = 45;

/**
 * Records watch time for live attendance while the student stays in the live room.
 * Independent of LiveKit media socket state so attendance still records if video/LiveKit is unavailable.
 */
export function LiveAttendanceTracker({
  scheduleId,
  enabled = true,
}: {
  scheduleId: string;
  enabled?: boolean;
}) {
  const unsavedSecondsRef = useRef(0);

  const flush = useCallback(
    async (keepalive = false) => {
      const pending = unsavedSecondsRef.current;
      if (!scheduleId || pending <= 0) return;

      const chunk = Math.min(MAX_CHUNK_SECONDS, pending);
      unsavedSecondsRef.current = Math.max(0, pending - chunk);

      if (keepalive && typeof window !== "undefined") {
        const apiBase = process.env.NEXT_PUBLIC_API_URL || "";
        fetch(`${apiBase}/attendance/live/${scheduleId}/heartbeat`, {
          method: "POST",
          credentials: "include",
          keepalive: true,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ seconds: chunk }),
        }).catch(() => {
          /* ignore network errors on unload */
        });
        return;
      }

      try {
        await sendLiveAttendanceHeartbeat(scheduleId, chunk);
      } catch {
        unsavedSecondsRef.current += chunk;
      }
    },
    [scheduleId],
  );

  useEffect(() => {
    if (!enabled || !scheduleId) return;

    // Record initial presence right away when joining a live broadcast.
    sendLiveAttendanceHeartbeat(scheduleId, 0).catch(() => {
      /* session may still be in waiting state */
    });

    const secondTimer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      unsavedSecondsRef.current += 1;
      if (unsavedSecondsRef.current >= FLUSH_INTERVAL_SECONDS) {
        void flush(false);
      }
    }, 1000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        void flush(true);
      }
    };

    const handlePageHide = () => {
      void flush(true);
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      clearInterval(secondTimer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);
      void flush(true);
    };
  }, [enabled, flush, scheduleId]);

  return null;
}
