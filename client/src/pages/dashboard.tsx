import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, CheckCircle2, FileText, Gavel, MailPlus, ShieldAlert } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";

type Run = {
  id: number;
  startedAt: string;
  finishedAt: string;
  status: string;
  scannedCount: number;
  relevantCount: number;
  attentionCount: number;
  summary: string;
};

type Item = {
  id: number;
  subject: string;
  fromEmail: string;
  receivedAt: string;
  category: string;
  priority: string;
  attentionRequired: boolean;
  replyLanguage: string;
  whyImportant: string;
  recommendedAction: string;
  extractedTermsJson: string;
  attachmentsJson: string;
  bodyPreview: string;
  draftBody: string;
  draftStatus: string;
  webLink: string;
};

function priorityVariant(priority: string) {
  if (priority === "Vysoká") return "destructive" as const;
  if (priority === "Střední") return "secondary" as const;
  return "outline" as const;
}

export default function DashboardPage() {
  const { toast } = useToast();
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const latestQuery = useQuery<{ run?: Run; items: Item[] }>({
    queryKey: ["/api/latest"],
  });

  const runMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/run-triage", {});
      return res.json();
    },
    onSuccess: () => {
      latestQuery.refetch();
      toast({ title: "Kontrola dokončena", description: "Schránka byla ručně vyhodnocena a přehled byl aktualizován." });
    },
    onError: (error: any) => {
      toast({ title: "Kontrola selhala", description: error.message, variant: "destructive" });
    },
  });

  const draftMutation = useMutation({
    mutationFn: async (itemId: number) => {
      const res = await apiRequest("POST", `/api/items/${itemId}/draft`, {});
      return res.json();
    },
    onSuccess: () => {
      latestQuery.refetch();
      toast({ title: "Draft vytvořen", description: "Koncept odpovědi byl uložen do Outlooku." });
    },
    onError: (error: any) => {
      toast({ title: "Draft se nepodařilo vytvořit", description: error.message, variant: "destructive" });
    },
  });

  const items = latestQuery.data?.items ?? [];
  const selected = items.find((item) => item.id === selectedId) ?? items[0];
  const attentionItems = useMemo(() => items.filter((item) => item.attentionRequired), [items]);
  const regularItems = useMemo(() => items.filter((item) => !item.attentionRequired), [items]);

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 py-6 md:px-6">
      <section className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl font-semibold">Ruční kontrola právní schránky</CardTitle>
            <CardDescription>
              Spuštění načte relevantní komunikaci z Outlooku, rozdělí ji do právních kategorií, označí priority a připraví koncepty odpovědí.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Button onClick={() => runMutation.mutate()} disabled={runMutation.isPending} data-testid="button-run-triage">
              {runMutation.isPending ? "Probíhá kontrola" : "Spustit kontrolu"}
            </Button>
            <div className="text-sm text-muted-foreground" data-testid="text-run-status">
              {latestQuery.data?.run ? `Poslední běh: ${new Date(latestQuery.data.run.finishedAt).toLocaleString("cs-CZ")}` : "Zatím nebyl spuštěn žádný běh."}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Stav posledního běhu</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-3">
            <div className="rounded-md bg-card p-3">
              <div className="text-xs text-muted-foreground">Načteno</div>
              <div className="text-lg font-semibold" data-testid="stat-scanned">{latestQuery.data?.run?.scannedCount ?? 0}</div>
            </div>
            <div className="rounded-md bg-card p-3">
              <div className="text-xs text-muted-foreground">Relevantní</div>
              <div className="text-lg font-semibold" data-testid="stat-relevant">{latestQuery.data?.run?.relevantCount ?? 0}</div>
            </div>
            <div className="rounded-md bg-card p-3">
              <div className="text-xs text-muted-foreground">CEO pozornost</div>
              <div className="text-lg font-semibold" data-testid="stat-attention">{latestQuery.data?.run?.attentionCount ?? 0}</div>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg font-semibold">Vyžaduje vaši pozornost</CardTitle>
              <CardDescription>Zobrazují se pouze položky, které skutečně vyžadují CEO zásah.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {attentionItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-border px-6 py-10 text-center" data-testid="empty-attention">
                  <CheckCircle2 className="mb-3 h-8 w-8 text-muted-foreground" />
                  <div className="text-base font-medium">Žádné nové CEO položky</div>
                  <p className="mt-2 max-w-[42ch] text-sm text-muted-foreground">Po poslední kontrole nebyla nalezena žádná nová právní nebo compliance položka, která by vyžadovala vaši osobní pozornost.</p>
                </div>
              ) : (
                attentionItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className="w-full rounded-md border border-border bg-card p-4 text-left"
                    data-testid={`attention-item-${item.id}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-start gap-2 pr-2">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                        <span className="min-w-0 break-words text-sm font-semibold leading-6 text-foreground">{item.subject}</span>
                      </div>
                      <Badge variant={priorityVariant(item.priority)}>{item.priority}</Badge>
                    </div>
                    <p className="mt-2 break-words text-sm text-muted-foreground">{item.whyImportant}</p>
                    <div className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
                      <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span className="min-w-0 break-words leading-5">{item.recommendedAction}</span>
                    </div>
                  </button>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg font-semibold">Všechny relevantní položky</CardTitle>
              <CardDescription>Právně a compliance relevantní zprávy z posledního ručního běhu.</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[420px] pr-4">
                <div className="flex flex-col gap-3">
                  {[...attentionItems, ...regularItems].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full rounded-md border p-4 text-left ${selected?.id === item.id ? "border-foreground/20 bg-muted/40" : "border-border bg-card"}`}
                      data-testid={`item-${item.id}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1 pr-2">
                          <div className="break-words text-sm font-semibold leading-6 text-foreground">{item.subject}</div>
                          <div className="break-words text-xs text-muted-foreground">{item.fromEmail} · {new Date(item.receivedAt).toLocaleString("cs-CZ")}</div>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <Badge variant="outline">{item.category}</Badge>
                          <Badge variant={priorityVariant(item.priority)}>{item.priority}</Badge>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Detail položky</CardTitle>
            <CardDescription>Zobrazení extrahovaných termínů, doporučení a návrhu odpovědi.</CardDescription>
          </CardHeader>
          <CardContent>
            {!selected ? (
              <div className="flex min-h-[560px] items-center justify-center rounded-md border border-dashed border-border" data-testid="empty-detail">
                <div className="text-center text-sm text-muted-foreground">Po spuštění kontroly nebo výběru položky se zde zobrazí detail.</div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={priorityVariant(selected.priority)}>{selected.priority}</Badge>
                  <Badge variant="outline">{selected.category}</Badge>
                  <Badge variant="outline">{selected.replyLanguage}</Badge>
                  {selected.draftStatus === "created" ? <Badge variant="secondary">Draft uložen</Badge> : <Badge variant="outline">Draft nepřipraven</Badge>}
                </div>

                <div>
                  <h2 className="break-words text-lg font-semibold text-foreground" data-testid="text-selected-subject">{selected.subject}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{selected.fromEmail} · {new Date(selected.receivedAt).toLocaleString("cs-CZ")}</p>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-md bg-muted/40 p-4">
                    <div className="mb-2 flex items-center gap-2 text-sm font-medium text-foreground"><AlertTriangle className="h-4 w-4" /> Proč je to důležité</div>
                    <p className="text-sm text-muted-foreground">{selected.whyImportant}</p>
                  </div>
                  <div className="rounded-md bg-muted/40 p-4">
                    <div className="mb-2 flex items-center gap-2 text-sm font-medium text-foreground"><Gavel className="h-4 w-4" /> Doporučený další krok</div>
                    <p className="text-sm text-muted-foreground">{selected.recommendedAction}</p>
                  </div>
                </div>

                <div className="rounded-md bg-card p-4">
                  <div className="mb-3 flex items-center gap-2 text-sm font-medium text-foreground"><FileText className="h-4 w-4" /> Extrahované termíny</div>
                  <div className="grid gap-3 md:grid-cols-2">
                    {Object.entries(JSON.parse(selected.extractedTermsJson || "{}")).map(([key, value]) => (
                      <div key={key} className="rounded-md border border-border p-3" data-testid={`term-${key}`}>
                        <div className="text-xs uppercase tracking-wide text-muted-foreground">{key}</div>
                        <div className="mt-2 text-sm text-foreground">{Array.isArray(value) && value.length ? value.join(", ") : "—"}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-md bg-card p-4">
                  <div className="mb-2 text-sm font-medium text-foreground">Náhled zprávy</div>
                  <p className="text-sm leading-6 text-muted-foreground" data-testid="text-body-preview">{selected.bodyPreview}</p>
                </div>

                <Separator />

                <div className="rounded-md bg-card p-4">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-foreground">Návrh odpovědi</div>
                      <p className="mt-1 text-xs text-muted-foreground">Draft se ukládá přímo do Outlooku. U starších zpráv ve vlákně může Outlook vyžadovat otevření novější odpovědi.</p>
                    </div>
                    <Button
                      variant="default"
                      onClick={() => draftMutation.mutate(selected.id)}
                      disabled={draftMutation.isPending}
                      data-testid="button-create-draft"
                    >
                      <MailPlus className="mr-2 h-4 w-4" />
                      Uložit draft do Outlooku
                    </Button>
                  </div>
                  <pre className="whitespace-pre-wrap rounded-md bg-muted/40 p-4 text-sm leading-6 text-foreground" data-testid="text-draft-body">{selected.draftBody}</pre>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
