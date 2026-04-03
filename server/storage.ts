import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import { desc, eq } from "drizzle-orm";
import {
  appSettings,
  type AppSetting,
  type InsertAppSetting,
  type InsertTriageItem,
  type InsertTriageRun,
  triageItems,
  triageRuns,
  type TriageItem,
  type TriageRun,
} from "@shared/schema";

const sqlite = new Database("data.db");
sqlite.pragma("journal_mode = WAL");
sqlite.exec(`
  CREATE TABLE IF NOT EXISTS triage_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    started_at TEXT NOT NULL,
    finished_at TEXT NOT NULL,
    status TEXT NOT NULL,
    scanned_count INTEGER NOT NULL DEFAULT 0,
    relevant_count INTEGER NOT NULL DEFAULT 0,
    attention_count INTEGER NOT NULL DEFAULT 0,
    summary TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS triage_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id INTEGER NOT NULL,
    email_id TEXT NOT NULL,
    thread_id TEXT NOT NULL,
    connection_id INTEGER,
    received_at TEXT NOT NULL,
    from_email TEXT NOT NULL,
    from_domain TEXT NOT NULL,
    subject TEXT NOT NULL,
    category TEXT NOT NULL,
    priority TEXT NOT NULL,
    attention_required INTEGER NOT NULL DEFAULT 0,
    reply_language TEXT NOT NULL,
    why_important TEXT NOT NULL,
    recommended_action TEXT NOT NULL,
    extracted_terms_json TEXT NOT NULL,
    to_json TEXT NOT NULL,
    cc_json TEXT NOT NULL,
    attachments_json TEXT NOT NULL,
    body_preview TEXT NOT NULL,
    web_link TEXT NOT NULL,
    draft_body TEXT NOT NULL,
    draft_status TEXT NOT NULL DEFAULT 'not_created',
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS app_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT NOT NULL UNIQUE,
    value_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

export const db = drizzle(sqlite);

export interface IStorage {
  createTriageRun(run: InsertTriageRun): Promise<TriageRun>;
  listTriageRuns(limit?: number): Promise<TriageRun[]>;
  getTriageRun(id: number): Promise<TriageRun | undefined>;
  replaceRunItems(runId: number, items: InsertTriageItem[]): Promise<void>;
  listRunItems(runId: number): Promise<TriageItem[]>;
  getLatestRunWithItems(): Promise<{ run: TriageRun | undefined; items: TriageItem[] }>;
  updateDraftStatus(itemId: number, draftStatus: string): Promise<TriageItem | undefined>;
  getItem(itemId: number): Promise<TriageItem | undefined>;
  setSetting(setting: InsertAppSetting): Promise<AppSetting>;
  getSetting(key: string): Promise<AppSetting | undefined>;
  listSettings(): Promise<AppSetting[]>;
}

export class DatabaseStorage implements IStorage {
  async createTriageRun(run: InsertTriageRun): Promise<TriageRun> {
    return db.insert(triageRuns).values(run).returning().get();
  }

  async listTriageRuns(limit = 20): Promise<TriageRun[]> {
    return db.select().from(triageRuns).orderBy(desc(triageRuns.id)).limit(limit).all();
  }

  async getTriageRun(id: number): Promise<TriageRun | undefined> {
    return db.select().from(triageRuns).where(eq(triageRuns.id, id)).get();
  }

  async replaceRunItems(runId: number, items: InsertTriageItem[]): Promise<void> {
    db.delete(triageItems).where(eq(triageItems.runId, runId)).run();
    if (items.length > 0) {
      db.insert(triageItems).values(items).run();
    }
  }

  async listRunItems(runId: number): Promise<TriageItem[]> {
    return db.select().from(triageItems).where(eq(triageItems.runId, runId)).orderBy(desc(triageItems.id)).all();
  }

  async getLatestRunWithItems(): Promise<{ run: TriageRun | undefined; items: TriageItem[] }> {
    const run = db.select().from(triageRuns).orderBy(desc(triageRuns.id)).get();
    if (!run) {
      return { run: undefined, items: [] };
    }
    const items = db.select().from(triageItems).where(eq(triageItems.runId, run.id)).orderBy(desc(triageItems.id)).all();
    return { run, items };
  }

  async updateDraftStatus(itemId: number, draftStatus: string): Promise<TriageItem | undefined> {
    db.update(triageItems).set({ draftStatus }).where(eq(triageItems.id, itemId)).run();
    return db.select().from(triageItems).where(eq(triageItems.id, itemId)).get();
  }

  async getItem(itemId: number): Promise<TriageItem | undefined> {
    return db.select().from(triageItems).where(eq(triageItems.id, itemId)).get();
  }

  async setSetting(setting: InsertAppSetting): Promise<AppSetting> {
    const existing = db.select().from(appSettings).where(eq(appSettings.key, setting.key)).get();
    if (existing) {
      db.update(appSettings)
        .set({ valueJson: setting.valueJson, updatedAt: setting.updatedAt })
        .where(eq(appSettings.key, setting.key))
        .run();
      return db.select().from(appSettings).where(eq(appSettings.key, setting.key)).get()!;
    }
    return db.insert(appSettings).values(setting).returning().get();
  }

  async getSetting(key: string): Promise<AppSetting | undefined> {
    return db.select().from(appSettings).where(eq(appSettings.key, key)).get();
  }

  async listSettings(): Promise<AppSetting[]> {
    return db.select().from(appSettings).orderBy(desc(appSettings.id)).all();
  }
}

export const storage = new DatabaseStorage();
