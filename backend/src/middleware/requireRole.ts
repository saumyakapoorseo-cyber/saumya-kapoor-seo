import type { Request, Response, NextFunction } from "express";
import { requireAdmin } from "./requireAdmin";

type Role = "owner" | "admin" | "editor";
const rank: Record<Role, number> = { editor: 1, admin: 2, owner: 3 };

export function requireRole(minimum: Role) {
  return (req: Request, res: Response, next: NextFunction) => {
    void requireAdmin(req, res, () => {
      const role = res.locals.adminUser?.role as Role | undefined;
      if (!role || rank[role] < rank[minimum]) {
        return res.status(403).json({ error: "You do not have permission to perform this action" });
      }
      next();
    });
  };
}
