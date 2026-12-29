import { Link } from "@tanstack/react-router";
import { useCan } from "@/components/admin/meta";

const TABS = [
  { to: "/admin/internships", label: "Postings" },
  { to: "/admin/internships/applications", label: "Applications" },
  { to: "/admin/internships/placements", label: "Placements" },
] as const;

/** Section switcher shared by the three internship screens. */
export function InternshipsTabs() {
  const canLeads = useCan("leads:read");
  return (
    <nav
      aria-label="Internships sections"
      className="mb-6 flex flex-wrap gap-1 border-b border-border"
    >
      {TABS.map((t) => (
        <Link
          key={t.to}
          to={t.to}
          activeOptions={{ exact: true }}
          className="-mb-px border-b-2 border-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
          activeProps={{ className: "border-accent text-foreground" }}
        >
          {t.label}
        </Link>
      ))}
      {/* Job applications arrive as enquiries, so they are worked in the leads pipeline. */}
      {canLeads && (
        <Link
          to="/admin/leads"
          search={{ kind: "career_application" } as never}
          className="-mb-px border-b-2 border-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          Careers
        </Link>
      )}
    </nav>
  );
}
