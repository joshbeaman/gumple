"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { OFFSET_COOKIE, deviceOffset } from "@/lib/game";

/**
 * Tells the server which time zone the player's device is set to, so their day
 * changes at their own midnight. Checked again whenever they come back to the
 * page, in case they have travelled or the clocks have changed.
 */
export function LocalDay() {
  const router = useRouter();
  useEffect(() => {
    function check() {
      if (document.hidden) return;
      const cookie = `${OFFSET_COOKIE}=${deviceOffset()}`;
      if (document.cookie.split("; ").includes(cookie)) return;
      document.cookie = `${cookie}; path=/; max-age=${400 * 24 * 60 * 60}; samesite=lax`;
      router.refresh();
    }
    check();
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [router]);
  return null;
}
