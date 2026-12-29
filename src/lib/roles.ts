/** Roles that have the console. The server decides what each may do; this only decides who is offered the link. */
const CONSOLE_ROLES = ["admin", "editor", "support", "instructor"];

/** The label of the console link for these roles, or null when the person has no console. */
export function consoleLabel(roles: readonly string[]): string | null {
  const mine = roles.filter((r) => CONSOLE_ROLES.includes(r));
  if (mine.length === 0) return null;
  return mine.every((r) => r === "instructor") ? "Teaching console" : "Admin console";
}
