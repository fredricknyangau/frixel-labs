/** Console navigation. `permission` hides an entry the caller cannot use; the API still enforces it. */
export interface NavItem {
  label: string;
  href: string | null; // null = not built yet (shown as "Soon")
  permission?: string;
}

export const NAV: { heading: string; items: NavItem[] }[] = [
  { heading: "Operations", items: [{ label: "Overview", href: "/" }] },
  {
    heading: "Academy",
    items: [
      { label: "Access requests", href: "/access-requests", permission: "academy.requests:read" },
      { label: "Invites", href: "/invites", permission: "academy.invites:read" },
      { label: "Learners", href: null, permission: "academy.learners:read" },
      { label: "Submissions", href: null, permission: "academy.submissions:read" },
    ],
  },
  { heading: "Platform", items: [{ label: "Team & access", href: null, permission: "identity.staff:read" }, { label: "Audit log", href: "/audit", permission: "platform.audit:read" }] },
];
