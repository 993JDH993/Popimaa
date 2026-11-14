import { createHmac, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { parse } from "cookie";

const COOKIE = "popschool_admin";
const DAY = 7 * 24 * 60 * 60 * 1000;
function secret() { return process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || ""; }
function signature(value: string) { return createHmac("sha256", secret()).update(value).digest("base64url"); }
export function configuredLocalAdmin() { return Boolean(process.env.ADMIN_PASSWORD && secret()); }
export function issueLocalSession(res: Response, req: Request) {
  const expires = Date.now() + DAY;
  const value = `${expires}.${signature(String(expires))}`;
  res.cookie(COOKIE, value, { httpOnly: true, sameSite: "lax", secure: req.secure, path: "/", maxAge: DAY });
}
export function clearLocalSession(res: Response, req: Request) {
  res.clearCookie(COOKIE, { httpOnly: true, sameSite: "lax", secure: req.secure, path: "/" });
}
export function localAdminFromRequest(req: Request) {
  if (!configuredLocalAdmin()) return null;
  const value = parse(req.headers.cookie || "")[COOKIE];
  const [expires, supplied] = value?.split(".") ?? [];
  if (!expires || !supplied || Number(expires) <= Date.now()) return null;
  const expected = signature(expires);
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const now = new Date();
  return { id: 0, openId: "local-admin", name: "Administrator", email: process.env.ADMIN_EMAIL || "admin", loginMethod: "password", role: "admin", createdAt: now, updatedAt: now, lastSignedIn: now } as const;
}
