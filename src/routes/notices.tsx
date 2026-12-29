import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { RowsSkeleton } from "@/components/site/Skeletons";
import { authHead, failureText } from "@/components/auth/helpers";
import { NOTICE_KEYS, noticePath, noticeText, noticesApi } from "@/lib/notices";
import type { Notice } from "@/lib/notices";
import { useSession } from "@/lib/session";

export const Route = createFileRoute("/notices")({
  head: authHead("Notices"),
  component: NoticesPage,
});

const day = (iso: string): string =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

function NoticesPage() {
  const session = useSession();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (session.status === "anonymous") void navigate({ to: "/login", replace: true });
  }, [session.status, navigate]);
  const query = useQuery({
    queryKey: NOTICE_KEYS.list(page),
    enabled: session.status === "authenticated",
    refetchOnWindowFocus: "always",
    queryFn: async () => {
      const r = await noticesApi.list(page);
      if (!r.ok) throw new Error(r.reason);
      return r.data;
    },
  });
  const refresh = () => client.invalidateQueries({ queryKey: NOTICE_KEYS.all });
  const open = async (n: Notice) => {
    // Going there matters more than the read mark: a failed mark does not hold the person back.
    if (!n.read) await noticesApi.markRead(n.id);
    void refresh();
    await navigate({ href: noticePath(n.path) });
  };
  const readAll = async () => {
    const r = await noticesApi.markAllRead();
    setFailed(!r.ok);
    await refresh();
  };
  const data = query.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  return (
    <section className="container-mdl max-w-3xl py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl text-primary">Notices</h1>
        {data && data.unread > 0 ? (
          <Button variant="outline" size="sm" onClick={() => void readAll()}>
            Mark all as read
          </Button>
        ) : null}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">Notices are removed after 90 days.</p>
      {failed ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          We could not mark them as read. Try again.
        </p>
      ) : null}
      <div className="mt-6">
        {query.isError ? (
          <div role="alert" className="rounded-xl border border-destructive/40 p-4 text-sm">
            <p className="text-destructive">{failureText(query.error.message)}</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => void query.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : !data ? (
          <RowsSkeleton label="Loading notices…" rows={4} />
        ) : data.items.length === 0 ? (
          <p className="rounded-xl border border-border p-6 text-muted-foreground">
            No notices. Reviews, application updates and certificates appear here.
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {data.items.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => void open(n)}
                  className="flex w-full items-start gap-3 p-4 text-left hover:bg-muted"
                >
                  <span
                    aria-hidden
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-transparent" : "bg-accent"}`}
                  />
                  <span className="min-w-0">
                    <span className={`block ${n.read ? "" : "font-semibold"}`}>
                      {noticeText(n.kind)}
                      {n.read ? null : <span className="sr-only"> (unread)</span>}
                    </span>
                    <span className="block break-words text-sm text-muted-foreground">
                      {n.subject} · {day(n.createdAt)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {pages > 1 ? (
        <nav aria-label="Pagination" className="mt-4 flex items-center justify-between text-sm">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Newer
          </Button>
          <span className="text-muted-foreground">
            Page {page} of {pages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= pages}
            onClick={() => setPage(page + 1)}
          >
            Older
          </Button>
        </nav>
      ) : null}
    </section>
  );
}
