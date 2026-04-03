import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const triageRuns = sqliteTable("triage_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  startedAt: text("started_at").notNull(),
  finishedAt: text("finished_at").notNull(),
  status: text("status").notNull(),
  scannedCount: integer("scanned_count").notNull().default(0),
  relevantCount: integer("relevant_count").notNull().default(0),
  attentionCount: integer("attention_count").notNull().default(0),
  summary: text("summary").notNull(),
});

export const triageItems = sqliteTable("triage_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  runId: integer("run_id").notNull(),
  emailId: text("email_id").notNull(),
  threadId: text("thread_id").notNull(),
  connectionId: integer("connection_id"),
  receivedAt: text("received_at").notNull(),
  fromEmail: text("from_email").notNull(),
  fromDomain: text("from_domain").notNull(),
  subject: text("subject").notNull(),
  category: text("category").notNull(),
  priority: text("priority").notNull(),
  attentionRequired: integer("attention_required", { mode: "boolean" }).notNull().default(false),
  replyLanguage: text("reply_language").notNull(),
  whyImportant: text("why_important").notNull(),
  recommendedAction: text("recommended_action").notNull(),
  extractedTermsJson: text("extracted_terms_json").notNull(),
  toJson: text("to_json").notNull(),
  ccJson: text("cc_json").notNull(),
  attachmentsJson: text("attachments_json").notNull(),
  bodyPreview: text("body_preview").notNull(),
  webLink: text("web_link").notNull(),
  draftBody: text("draft_body").notNull(),
  draftStatus: text("draft_status").notNull().default("not_created"),
  createdAt: text("created_at").notNull(),
});

export const appSettings = sqliteTable("app_settings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  key: text("key").notNull().unique(),
  valueJson: text("value_json").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const insertTriageRunSchema = createInsertSchema(triageRuns).omit({ id: true });
export const insertTriageItemSchema = createInsertSchema(triageItems).omit({ id: true });
export const insertAppSettingSchema = createInsertSchema(appSettings).omit({ id: true });

export const extractedTermsSchema = z.object({
  regulators: z.array(z.string()),
  complaintSignals: z.array(z.string()),
  courtSignals: z.array(z.string()),
  counterparties: z.array(z.string()),
  companyNames: z.array(z.string()),
  amounts: z.array(z.string()),
  deadlines: z.array(z.string()),
  hearingDates: z.array(z.string()),
  jurisdictions: z.array(z.string()),
  contractNames: z.array(z.string()),
  amlkYcTerms: z.array(z.string()),
  uboMentions: z.array(z.string()),
  attachments: z.array(z.string()),
  nextSteps: z.array(z.string()),
});

export const rulesConfigSchema = z.object({
  categories: z.array(z.string()),
  highPriorityTriggers: z.array(z.string()),
  highPrioritySenders: z.array(z.string()),
  ignoredDomains: z.array(z.string()),
  ignoredSubjectKeywords: z.array(z.string()),
  scanQueries: z.array(z.string()),
});

export type InsertTriageRun = z.infer<typeof insertTriageRunSchema>;
export type TriageRun = typeof triageRuns.$inferSelect;
export type InsertTriageItem = z.infer<typeof insertTriageItemSchema>;
export type TriageItem = typeof triageItems.$inferSelect;
export type InsertAppSetting = z.infer<typeof insertAppSettingSchema>;
export type AppSetting = typeof appSettings.$inferSelect;
export type ExtractedTerms = z.infer<typeof extractedTermsSchema>;
export type RulesConfig = z.infer<typeof rulesConfigSchema>;
