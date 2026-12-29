import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { NOTICE_KEYS, noticesApi } from "@/lib/notices";

/** Unread count, asked again whenever the window comes back into focus. No websockets and no timer. */
export function NoticeBell({ onClick }: { onClick?: () => void }) {
  const query = useQuery({
    queryKey: NOTICE_KEYS.unread,
    staleTime: 30_000,
    refetchOnWindowFocus: "always",
    retry: false,
    queryFn: async () => {
      const r = await noticesApi.unreadCount();
      if (!r.ok) throw new Error(r.reason);
      return r.data.unread;
    },
  });
  const unread = query.data ?? 0;
  return (
    <Link
      to="/notices"
      onClick={onClick}
      aria-label={unread > 0 ? `Notices, ${String(unread)} unread` : "Notices"}
      className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md hover:bg-muted"
    >
      <Bell className="h-4 w-4" aria-hidden />
      {unread > 0 ? (
        <span
          aria-hidden
          className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground"
        >
          {unread > 9 ? "9+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
