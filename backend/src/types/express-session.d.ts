import "express-session";
declare module "express-session" { interface SessionData { adminUserId?: string; pendingMfaUserId?: string; pendingMfaStartedAt?: number; pendingMfaSecret?: string; } }
