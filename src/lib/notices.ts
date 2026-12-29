import { request } from "./api";

/** In-app notices (Sprint 18, U4; backend modules/notices). */
export type NoticeKind =
  | "assignment_accepted"
  | "assignment_revision"
  | "quiz_reopened"
  | "application_shortlisted"
  | "application_interview"
  | "application_offered"
  | "application_rejected"
  | "application_placed"
  | "application_message"
  | "certificate_issued"
  | "certificate_revoked";

export interface Notice {
  id: string;
  kind: NoticeKind;
  subject: string;
  path: string;
  createdAt: string;
  read: boolean;
}

const TEXT: Record<NoticeKind, string> = {
  assignment_accepted: "Your work was accepted",
  assignment_revision: "Your work needs changes",
  quiz_reopened: "You have another quiz attempt",
  application_shortlisted: "Your application was shortlisted",
  application_interview: "You are invited to an interview",
  application_offered: "You have an internship offer",
  application_rejected: "Your application was not successful",
  application_placed: "Your internship placement is set",
  application_message: "New message about your application",
  certificate_issued: "Your certificate is ready",
  certificate_revoked: "A certificate is no longer valid",
};

/** A kind this copy of the site does not know yet still reads sensibly. */
export const noticeText = (kind: string): string =>
  Object.hasOwn(TEXT, kind) ? TEXT[kind as NoticeKind] : "You have an update";

/** Only a path on this site is ever followed. */
export const noticePath = (path: string): string =>
  path.startsWith("/") && !path.startsWith("//") && !path.includes("\\") ? path : "/learning";

export const NOTICE_KEYS = {
  all: ["notices"] as const,
  unread: ["notices", "unread"] as const,
  list: (page: number) => ["notices", "list", page] as const,
};

export const noticesApi = {
  list: (page: number) =>
    request<{
      items: Notice[];
      total: number;
      page: number;
      pageSize: number;
      unread: number;
    }>("GET", `/notices?page=${String(page)}`),
  unreadCount: () => request<{ unread: number }>("GET", "/notices/unread-count"),
  markRead: (id: string) =>
    request<undefined>("POST", `/notices/${encodeURIComponent(id)}/read`, {}),
  markAllRead: () => request<undefined>("POST", "/notices/read-all", {}),
};
