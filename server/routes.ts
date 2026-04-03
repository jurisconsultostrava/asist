import type { Express } from "express";
import { createServer, type Server } from "http";
import { execFileSync } from "child_process";
import { z } from "zod";
import { storage } from "./storage";
import {
  extractedTermsSchema,
  insertAppSettingSchema,
  rulesConfigSchema,
  type ExtractedTerms,
  type RulesConfig,
} from "@shared/schema";

const SETTINGS_KEY = "rules_config";

const defaultRules: RulesConfig = {
  categories: [
    "licence",
    "stížnosti",
    "KYC/AML",
    "revize smluv",
    "spory",
    "board matters",
    "admin",
  ],
  highPriorityTriggers: [
    "čnb",
    "cnb",
    "nbs",
    "finma",
    "complaint",
    "client complaint",
    "stížnost",
    "reklamace",
    "žaloba",
    "soud",
    "court filing",
    "předvolání",
    "exekuce",
    "exekuční",
    "predzalobni",
    "předžalobní",
    "urgent",
    "lhůta",
    "deadline",
  ],
  highPrioritySenders: ["@cnb.cz", "@nbs.sk", "@finma.ch", "@justice.cz"],
  ignoredDomains: ["fayn.cz", "womenonboards.cz", "beck-online.cz", "vzornepravo.cz"],
  ignoredSubjectKeywords: ["vyúčtování", "invoice", "newsletter", "odběr", "potvrzení objednávky"],
  scanQueries: [
    "",
    "in:Inbox",
    "CNB",
    "ČNB",
    "NBS",
    "FINMA",
    "stížnost",
    "reklamace",
    "complaint",
    "AML",
    "KYC",
    "žaloba",
    "soud",
    "předvolání",
    "exekuce",
    "předžalobní",
    "licence",
    "smlouva",
    "board",
    "představenstvo",
  ],
};

function callExternalTool<T = any>(toolName: string, argumentsPayload: Record<string, unknown>) {
  const payload = JSON.stringify({
    source_id: "outlook",
    tool_name: toolName,
    arguments: argumentsPayload,
  });
  const stdout = execFileSync("external-tool", ["call", payload], { encoding: "utf8" });
  return JSON.parse(stdout) as T;
}

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function uniqueStrings(values: string[]) {
  return Array.from(new Set(values.filter(Boolean)));
}

function normalizeRecipientList(value: unknown) {
  if (!Array.isArray(value)) return [] as string[];
  return uniqueStrings(
    value
      .map((entry) => {
        if (typeof entry === "string") return entry;
        if (entry && typeof entry === "object") {
          const record = entry as Record<string, unknown>;
          return typeof record.email === "string"
            ? record.email
            : typeof record.address === "string"
              ? record.address
              : typeof record.mail === "string"
                ? record.mail
                : "";
        }
        return "";
      })
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

function detectLanguage(subject: string, body: string) {
  const text = normalizeText(`${subject} ${body}`);
  const englishSignals = ["agreement", "attached", "please", "review", "court", "hearing"];
  const score = englishSignals.filter((s) => text.includes(s)).length;
  return score >= 2 ? "English" : "Čeština";
}

function extractEmailsDomain(email: string) {
  const parts = email.split("@");
  return parts[1]?.toLowerCase() ?? "";
}

function isInternalSender(email: string) {
  return extractEmailsDomain(email).endsWith("zlato.cz");
}

function isAutomaticReply(subject: string) {
  const text = normalizeText(subject || "");
  return text.startsWith("automaticka odpoved") || text.startsWith("automatic reply") || text.startsWith("out of office");
}

function parseSender(raw: string) {
  const emailMatch = raw.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const email = emailMatch?.[0] ?? raw.trim();
  return {
    email,
    domain: extractEmailsDomain(email),
  };
}

function extractTerms(email: any): ExtractedTerms {
  const body = `${email.subject}\n${email.body || ""}`;
  const text = normalizeText(body);
  const amounts = uniqueStrings(Array.from(body.matchAll(/[0-9]{1,3}(?:[ .][0-9]{3})*(?:[,.][0-9]{2})?\s?(?:kč|czk|eur|usd)/gi)).map((m) => m[0]));
  const deadlines = uniqueStrings(Array.from(body.matchAll(/(?:do|deadline|lh[uů]ta|termin|term[ií]n)[^\n\r.;]{0,60}/gi)).map((m) => m[0].trim()));
  const hearingDates = uniqueStrings(Array.from(body.matchAll(/(?:pojedn[aá]v[aá]n[ií]|hearing|predvolani|předvolání)[^\n\r.;]{0,80}/gi)).map((m) => m[0].trim()));
  const contractNames = uniqueStrings(Array.from(body.matchAll(/(?:agreement|smlouva|contract|dohoda)[^\n\r]{0,80}/gi)).map((m) => m[0].trim()));
  const regulators = uniqueStrings(["CNB", "ČNB", "NBS", "FINMA"].filter((r) => text.includes(normalizeText(r))));
  const complaintSignals = uniqueStrings(["stížnost", "reklamace", "complaint"].filter((r) => text.includes(normalizeText(r))));
  const courtSignals = uniqueStrings(["žaloba", "soud", "court filing", "předvolání", "exekuce", "exekuční", "předžalobní výzva"].filter((r) => text.includes(normalizeText(r))));
  const amlkYcTerms = uniqueStrings(["aml", "kyc", "ubo", "skutečný majitel", "evidence skutečných majitelů"].filter((r) => text.includes(normalizeText(r))));
  const jurisdictions = uniqueStrings(["Česká republika", "Slovensko", "Švýcarsko"].filter((r) => text.includes(normalizeText(r))));
  const companyNames = uniqueStrings(Array.from(body.matchAll(/[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ][A-Za-zÁČĎÉĚÍŇÓŘŠŤÚŮÝŽáčďéěíňóřšťúůýž0-9 .,&-]{2,40}(?:s\.r\.o\.|a\.s\.|AG|SA)?/g)).map((m) => m[0].trim()).filter((v) => /zlato|ibis|iamzlato|fmi|smartcompanies|ao/i.test(v)));
  const counterparties = uniqueStrings(companyNames.filter((v) => !/zlato/i.test(v)).slice(0, 6));
  const uboMentions = uniqueStrings(["UBO", "skutečný majitel", "vlastnická struktura"].filter((r) => text.includes(normalizeText(r))));
  const attachments = uniqueStrings((email.attachments || []).map((a: any) => a.filename));
  const nextSteps = uniqueStrings([
    complaintSignals.length ? "Prověřit klientskou stížnost a navrhnout odpověď" : "",
    courtSignals.length ? "Prověřit procesní stav a lhůty" : "",
    regulators.length ? "Prověřit regulatorní dopad a odpovědnou osobu" : "",
    amlkYcTerms.length ? "Prověřit AML/KYC a identifikační podklady" : "",
  ]);

  return extractedTermsSchema.parse({
    regulators,
    complaintSignals,
    courtSignals,
    counterparties,
    companyNames,
    amounts,
    deadlines,
    hearingDates,
    jurisdictions,
    contractNames,
    amlkYcTerms,
    uboMentions,
    attachments,
    nextSteps,
  });
}

function categoryForEmail(email: any, terms: ExtractedTerms) {
  const text = normalizeText(`${email.subject} ${email.body || ""}`);
  if (terms.regulators.length || /licence|licence|povoleni|regulator|dohled/.test(text)) return "licence";
  if (terms.complaintSignals.length) return "stížnosti";
  if (terms.amlkYcTerms.length) return "KYC/AML";
  if (/smlouva|agreement|contract|dohoda|supplementary agreement/.test(text)) return "revize smluv";
  if (terms.courtSignals.length) return "spory";
  if (/board|predstavenstvo|představenstvo|valna hromada|dozorci rada|jednatel|usneseni/.test(text)) return "board matters";
  return "admin";
}

function isIgnoredEmail(email: any, rules: RulesConfig) {
  const sender = parseSender(email.from_);
  const subject = normalizeText(email.subject || "");
  return (
    isAutomaticReply(email.subject || "") ||
    rules.ignoredDomains.some((domain) => sender.domain.endsWith(domain.replace(/^@/, ""))) ||
    rules.ignoredSubjectKeywords.some((keyword) => subject.includes(normalizeText(keyword)))
  );
}

function computePriority(email: any, terms: ExtractedTerms, category: string, rules: RulesConfig) {
  const sender = parseSender(email.from_);
  const text = normalizeText(`${email.subject} ${email.body || ""}`);
  const matchedTrigger = rules.highPriorityTriggers.some((t) => text.includes(normalizeText(t)));
  const matchedSender = rules.highPrioritySenders.some((t) => sender.email.toLowerCase().includes(t.replace(/^@/, "")) || sender.domain.includes(t.replace(/^@/, "")));
  if (matchedSender || terms.regulators.length || terms.complaintSignals.length || terms.courtSignals.length) return "Vysoká";
  if (category === "revize smluv" || category === "KYC/AML" || matchedTrigger) return "Střední";
  return "Nízká";
}

function whyImportant(email: any, terms: ExtractedTerms, category: string, priority: string) {
  if (priority === "Vysoká") {
    if (terms.regulators.length) return `Zmíněn regulátor ${terms.regulators.join(", ")} a je třeba okamžitě posoudit regulatorní dopad.`;
    if (terms.complaintSignals.length) return "Zpráva obsahuje klientskou stížnost nebo reklamační signál a vyžaduje řízenou odpověď.";
    if (terms.courtSignals.length) return "Zpráva obsahuje soudní nebo exekuční signál a může obsahovat procesní lhůtu nebo riziko.";
  }
  if (category === "revize smluv") return "E-mail souvisí se smluvním dokumentem nebo doplňkem a vyžaduje právní revizi.";
  if (category === "KYC/AML") return "E-mail obsahuje AML/KYC nebo UBO prvky, které je třeba ověřit před dalším krokem.";
  return "Relevantní právní nebo compliance komunikace evidovaná pro další posouzení.";
}

function recommendedAction(category: string, priority: string, terms: ExtractedTerms) {
  if (priority === "Vysoká") {
    if (terms.courtSignals.length) return "Okamžitě ověřit lhůty, procesní stav a připravit koordinovanou odpověď nebo obranu.";
    if (terms.complaintSignals.length) return "Prověřit skutkový stav, interní podklady a připravit formální odpověď klientovi.";
    if (terms.regulators.length) return "Prověřit odpovědnou osobu, relevantní licenci nebo regulatorní dopad a připravit stanovisko.";
  }
  if (category === "revize smluv") return "Doplnit právní připomínky a potvrdit finální znění nebo mechanismus plnění.";
  if (category === "KYC/AML") return "Zkompletovat identifikační a AML/KYC podklady před pokračováním.";
  if (category === "board matters") return "Potvrdit další interní schvalovací krok a odpovědnou osobu.";
  return "Evidovat a sledovat podle priority.";
}

function draftReply(email: any, category: string, priority: string, lang: string, terms: ExtractedTerms) {
  if (lang === "English") {
    return [
      "Hello,",
      "",
      "thank you for your email.",
      "",
      priority === "Vysoká"
        ? "We are treating this matter as a priority and are reviewing the relevant facts, timeline, and any procedural deadlines immediately."
        : "We are reviewing the matter and the relevant supporting documents.",
      category === "revize smluv"
        ? "Please let us know if there is a specific clause or wording you would like us to focus on in the current draft."
        : "Please send any missing supporting documents or references that should be taken into account.",
      terms.deadlines.length ? `We have noted the following deadline references: ${terms.deadlines.join("; ")}.` : "",
      "We will revert with a coordinated legal response shortly.",
      "",
      "Best regards",
    ].filter(Boolean).join("\n");
  }

  return [
    "Dobrý den,",
    "",
    "děkujeme za zaslanou zprávu.",
    "",
    priority === "Vysoká"
      ? "Tuto záležitost evidujeme jako prioritní a bezodkladně prověřujeme skutkový stav, související podklady i případné lhůty."
      : "Záležitost průběžně posuzujeme a prověřujeme související podklady.",
    category === "revize smluv"
      ? "Prosíme zároveň o potvrzení, zda máme v aktuálním návrhu zaměřit připomínky na konkrétní ustanovení nebo mechanismus plnění."
      : "Pokud máte k dispozici další podklady nebo přílohy, prosíme o jejich doplnění do tohoto vlákna.",
    terms.deadlines.length ? `Zaznamenali jsme také následující lhůty nebo termínové odkazy: ${terms.deadlines.join("; ")}.` : "",
    "Jakmile dokončíme prvotní posouzení, vrátíme se s doporučeným dalším postupem.",
    "",
    "S pozdravem",
  ].filter(Boolean).join("\n");
}

function pickBestThreadItem(items: Array<{
  email: any;
  category: string;
  priority: string;
  attentionRequired: boolean;
  replyLanguage: string;
  terms: ExtractedTerms;
  whyImportant: string;
  recommendedAction: string;
  ignored: boolean;
  sender: { email: string; domain: string };
  bodyPreview: string;
  draftBody: string;
}>) {
  return items.sort((a, b) => {
    const attentionScore = Number(b.attentionRequired) - Number(a.attentionRequired);
    if (attentionScore !== 0) return attentionScore;

    const externalScore = Number(!isInternalSender(b.sender.email)) - Number(!isInternalSender(a.sender.email));
    if (externalScore !== 0) return externalScore;

    const autoScore = Number(!isAutomaticReply(b.email.subject || "")) - Number(!isAutomaticReply(a.email.subject || ""));
    if (autoScore !== 0) return autoScore;

    const priorityRank = (value: string) => (value === "Vysoká" ? 3 : value === "Střední" ? 2 : 1);
    const priorityScore = priorityRank(b.priority) - priorityRank(a.priority);
    if (priorityScore !== 0) return priorityScore;

    return new Date(b.email.date || 0).getTime() - new Date(a.email.date || 0).getTime();
  })[0];
}

async function getRulesConfig() {
  const existing = await storage.getSetting(SETTINGS_KEY);
  if (!existing) {
    await storage.setSetting({
      key: SETTINGS_KEY,
      valueJson: JSON.stringify(defaultRules),
      updatedAt: new Date().toISOString(),
    });
    return defaultRules;
  }
  return rulesConfigSchema.parse(JSON.parse(existing.valueJson));
}

async function runMailboxTriage() {
  const rules = await getRulesConfig();
  const searchResult = callExternalTool<any>("search_email", { queries: rules.scanQueries });
  const emails = (searchResult?.email_results?.emails ?? []) as any[];
  const deduped = Array.from(new Map(emails.map((email) => [email.email_id, email])).values());

  const triaged = deduped.map((email) => {
    const terms = extractTerms(email);
    const category = categoryForEmail(email, terms);
    const ignored = isIgnoredEmail(email, rules);
    const priority = computePriority(email, terms, category, rules);
    const sender = parseSender(email.from_ || "");
    const attentionRequired = !ignored && priority === "Vysoká" && !isInternalSender(sender.email);
    const language = detectLanguage(email.subject || "", email.body || "");
    const bodyPreview = (email.snippet || email.body || "").slice(0, 500);

    return {
      email,
      category,
      priority,
      attentionRequired,
      replyLanguage: language,
      terms,
      whyImportant: whyImportant(email, terms, category, priority),
      recommendedAction: recommendedAction(category, priority, terms),
      ignored,
      sender,
      bodyPreview,
      draftBody: draftReply(email, category, priority, language, terms),
    };
  }).filter((item) => !item.ignored && item.category !== "admin");

  const triagedByThread = Array.from(
    triaged.reduce((map, item) => {
      const key = item.email.thread_id || item.email.email_id;
      const existing = map.get(key) || [];
      existing.push(item);
      map.set(key, existing);
      return map;
    }, new Map<string, typeof triaged>()).values(),
  ).map((items) => pickBestThreadItem(items));

  const attentionItems = triagedByThread.filter((item) => item.attentionRequired);
  const startedAt = new Date().toISOString();
  const finishedAt = new Date().toISOString();
  const summary = attentionItems.length
    ? attentionItems.map((item) => `• ${item.email.subject}: ${item.whyImportant}`).join("\n")
    : "V posledním běhu nebyla nalezena žádná nová položka, která by vyžadovala CEO pozornost.";

  const run = await storage.createTriageRun({
    startedAt,
    finishedAt,
    status: "completed",
    scannedCount: deduped.length,
    relevantCount: triagedByThread.length,
    attentionCount: attentionItems.length,
    summary,
  });

  await storage.replaceRunItems(
    run.id,
    triagedByThread.map((item) => ({
      runId: run.id,
      emailId: item.email.email_id,
      threadId: item.email.thread_id,
      connectionId: item.email.connection_id ?? null,
      receivedAt: item.email.date,
      fromEmail: item.sender.email,
      fromDomain: item.sender.domain,
      subject: item.email.subject,
      category: item.category,
      priority: item.priority,
      attentionRequired: item.attentionRequired,
      replyLanguage: item.replyLanguage,
      whyImportant: item.whyImportant,
      recommendedAction: item.recommendedAction,
      extractedTermsJson: JSON.stringify(item.terms),
      toJson: JSON.stringify(item.email.to || []),
      ccJson: JSON.stringify(item.email.cc || []),
      attachmentsJson: JSON.stringify((item.email.attachments || []).map((a: any) => ({ filename: a.filename, signedUrl: a.signed_url }))),
      bodyPreview: item.bodyPreview,
      webLink: item.email.web_link || "",
      draftBody: item.draftBody,
      draftStatus: "not_created",
      createdAt: new Date().toISOString(),
    })),
  );

  const items = await storage.listRunItems(run.id);
  return { run, items };
}

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  app.get("/api/health", async (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/config", async (_req, res) => {
    const rules = await getRulesConfig();
    res.json(rules);
  });

  app.post("/api/config", async (req, res) => {
    const parsed = rulesConfigSchema.parse(req.body);
    await storage.setSetting({
      key: SETTINGS_KEY,
      valueJson: JSON.stringify(parsed),
      updatedAt: new Date().toISOString(),
    });
    res.json(parsed);
  });

  app.post("/api/run-triage", async (_req, res) => {
    const result = await runMailboxTriage();
    res.json(result);
  });

  app.get("/api/latest", async (_req, res) => {
    const result = await storage.getLatestRunWithItems();
    res.json(result);
  });

  app.get("/api/runs", async (_req, res) => {
    const runs = await storage.listTriageRuns(30);
    res.json(runs);
  });

  app.get("/api/runs/:id", async (req, res) => {
    const id = Number(req.params.id);
    const run = await storage.getTriageRun(id);
    const items = await storage.listRunItems(id);
    res.json({ run, items });
  });

  app.post("/api/items/:id/draft", async (req, res) => {
    const id = Number(req.params.id);
    const item = await storage.getItem(id);
    if (!item) {
      return res.status(404).json({ message: "Položka nebyla nalezena." });
    }

    const draftSchema = z.object({
      body: z.string().min(1).optional(),
    });
    const parsed = draftSchema.parse(req.body || {});
    const body = parsed.body || item.draftBody;

    const originalTo = normalizeRecipientList(JSON.parse(item.toJson || "[]"));
    const originalCc = normalizeRecipientList(JSON.parse(item.ccJson || "[]"));
    const senderEmail = item.fromEmail.trim().toLowerCase();

    const to = uniqueStrings([...originalTo, senderEmail].filter(Boolean));
    const cc = uniqueStrings(originalCc.filter((email) => email && !to.includes(email)));

    try {
      callExternalTool("draft_email", {
        reply_to_email_id: item.emailId,
        thread_id: item.threadId,
        to,
        cc,
        bcc: [],
        subject: item.subject.startsWith("RE:") ? item.subject : `RE: ${item.subject}`,
        body,
      });
    } catch (error) {
      const rawMessage = error instanceof Error ? error.message : "Draft se nepodařilo vytvořit.";
      const message = rawMessage.includes("There are newer responses in this email thread")
        ? "Draft nelze uložit k této zprávě, protože ve vlákně už existuje novější odpověď. Otevřete novější položku ve stejném vlákně a akci zopakujte."
        : rawMessage.includes("Missing recipients from original email")
          ? "Draft nelze uložit, protože Outlook vyžaduje doplnit všechny původní adresáty tohoto vlákna."
          : rawMessage;
      return res.status(422).json({ message });
    }

    const updated = await storage.updateDraftStatus(id, "created");
    return res.json({ item: updated });
  });

  return httpServer;
}
