import { Link } from "@tanstack/react-router";
import type { Crumb } from "@/lib/breadcrumbs";

export function Breadcrumbs({
  ancestors,
  current,
}: {
  ancestors: readonly Crumb[];
  current: string;
}) {
  return (
    <nav aria-label="Breadcrumb" className="container-mdl pt-6 text-sm text-muted-foreground">
      <ol className="flex flex-wrap items-center gap-2">
        {ancestors.map((a) => (
          <li key={a.to} className="flex items-center gap-2">
            <Link to={a.to} className="underline">
              {a.name}
            </Link>
            <span aria-hidden>/</span>
          </li>
        ))}
        <li aria-current="page">{current}</li>
      </ol>
    </nav>
  );
}
