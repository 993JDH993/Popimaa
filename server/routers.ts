import { z } from "zod";
import { siteDataSchema } from "../shared/site-data";
import * as db from "./db";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, publicProcedure, router } from "./_core/trpc";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { clearLocalSession } from "./_core/localAuth";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      clearLocalSession(ctx.res, ctx.req);
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  content: router({
    read: publicProcedure.query(() => db.getSiteData()),
    save: adminProcedure.input(siteDataSchema).mutation(async ({ input }) => {
      await db.saveSiteData(input);
      return { success: true } as const;
    }),
  }),
});

export type AppRouter = typeof appRouter;
