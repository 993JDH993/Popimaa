import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from "@shared/const";
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { ENV } from "./env";
import type { TrpcContext } from "./context";

const t = initTRPC.context<TrpcContext>().create({ transformer: superjson });

export const router = t.router;
export const publicProcedure = t.procedure;

const requireUser = t.middleware(async ({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }
  return next({ ctx: { ...ctx, user: ctx.user } });
});

export const protectedProcedure = t.procedure.use(requireUser);

export function isConfiguredAdmin(user: { email?: string | null; openId?: string | null; role?: string | null }) {
  if (user.openId === "local-admin" && Boolean(process.env.ADMIN_PASSWORD)) return user.role === "admin";
  const ownerId = ENV.ownerOpenId.trim();
  const allowlist = ENV.adminEmail.split(",").map(value => value.trim().toLowerCase()).filter(Boolean);
  const identityAllowed = Boolean(ownerId && user.openId === ownerId) ||
    Boolean(user.email && allowlist.includes(user.email.trim().toLowerCase()));
  return user.role === "admin" && identityAllowed;
}

export const adminProcedure = t.procedure.use(
  t.middleware(async ({ ctx, next }) => {
    if (!ctx.user || !isConfiguredAdmin(ctx.user)) {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }
    return next({ ctx: { ...ctx, user: ctx.user } });
  }),
);
