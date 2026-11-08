/** Shapes of the API responses the console reads. The API is the contract; keep these in step with it. */
export interface Me {
  user: { id: string; email: string; displayName: string; roles: string[] };
  permissions: string[];
}

export interface AccessRequest {
  id: string;
  name: string;
  email: string;
  courseSlug: string | null;
  experienceLevel: string;
  hoursPerWeek: string;
  device: string;
  motivation: string;
  createdAt: string;
  status: "pending" | "approved" | "rejected";
  decision: null | { decidedAt: string; decidedBy: string; reason: string; courseSlug: string | null; inviteId: string | null };
}

export interface Invite {
  id: string;
  email: string;
  role: string;
  status: "open" | "used" | "expired" | "revoked";
  courseSlug: string | null;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  usedAt: string | null;
  revokedAt: string | null;
}

export interface IssuedInvite {
  id: string;
  email: string;
  expires_at: string;
  link: string;
}

export interface Overview {
  pending_requests: { count: number; latest: AccessRequest[] } | null;
  invites_expiring_24h: number | null;
}
