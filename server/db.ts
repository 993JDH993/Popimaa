import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, siteContent, users } from "../drizzle/schema";
import { SiteData, siteDataSchema } from "../shared/site-data";
import defaultData from "../shared/data.json";
import { ENV } from "./_core/env";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the database connection so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

function isConfiguredAdminIdentity(openId?: string | null, email?: string | null) {
  const ownerId = ENV.ownerOpenId.trim();
  const emails = ENV.adminEmail.split(",").map(value => value.trim().toLowerCase()).filter(Boolean);
  return Boolean(ownerId && openId === ownerId) || Boolean(email && emails.includes(email.trim().toLowerCase()));
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) throw new Error("Database is not available");

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod"] as const;
  type TextField = (typeof textFields)[number];
  const assignNullable = (field: TextField) => {
    const value = user[field];
    if (value === undefined) return;
    const normalized = value ?? null;
    values[field] = normalized;
    updateSet[field] = normalized;
  };
  textFields.forEach(assignNullable);

  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (isConfiguredAdminIdentity(user.openId, user.email)) {
    values.role = "admin";
    updateSet.role = "admin";
  }
  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();

  try {
    await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

function parseSiteData(raw: unknown): SiteData {
  const data = siteDataSchema.parse(raw);
  const rawAbout = raw && typeof raw === "object" ? Reflect.get(raw, "about") : undefined;
  const hasAboutImage = rawAbout && typeof rawAbout === "object" && Object.prototype.hasOwnProperty.call(rawAbout, "imageUrl");
  if (!hasAboutImage) data.about.imageUrl = data.gallery.find(item => item.imageUrl)?.imageUrl ?? "";
  return data;
}

export async function getSiteData(): Promise<SiteData> {
  const fallback = parseSiteData(defaultData);
  const db = await getDb();
  if (!db) {
    try { return parseSiteData(JSON.parse(await readFile(path.resolve("data/site.json"), "utf8"))); }
    catch { return fallback; }
  }
  try {
    const rows = await db.select({ payload: siteContent.payload }).from(siteContent)
      .where(eq(siteContent.contentKey, "main")).limit(1);
    if (!rows.length) return fallback;
    return parseSiteData(JSON.parse(rows[0].payload));
  } catch (error) {
    console.error("[Database] Could not read school content; using defaults:", error instanceof Error ? error.message : "unknown error");
    return fallback;
  }
}

export async function saveSiteData(data: SiteData): Promise<void> {
  const payload = JSON.stringify(siteDataSchema.parse(data), null, 2);
  const db = await getDb();
  if (!db) {
    const file = path.resolve("data/site.json");
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, payload, "utf8");
    return;
  }
  await db.insert(siteContent).values({ contentKey: "main", payload })
    .onDuplicateKeyUpdate({ set: { payload, updatedAt: new Date() } });
}
