import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type Run = {
  id: number;
  finishedAt: string;
  scannedCount: number;
  relevantCount: number;
  attentionCount: number;
  summary: string;
};

export default function HistoryPage() {
  const runsQuery = useQuery<Run[]>({ queryKey: ["/api/runs"] });
  const runs = runsQuery.data ?? [];

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 py-6 md:px-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-semibold">Historie ručních běhů</CardTitle>
          <CardDescription>Přehled předchozích kontrol schránky včetně stručného CEO shrnutí.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {runs.length === 0 ? (
            <div className="rounded-md border border-dashed border-border px-6 py-10 text-center text-sm text-muted-foreground" data-testid="empty-history">
              Zatím není uložena žádná historie ručních běhů.
            </div>
          ) : (
            runs.map((run) => (
              <div key={run.id} className="rounded-md border border-border bg-card p-4" data-testid={`run-${run.id}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-foreground">Běh #{run.id}</div>
                    <div className="text-xs text-muted-foreground">{new Date(run.finishedAt).toLocaleString("cs-CZ")}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Načteno {run.scannedCount}</Badge>
                    <Badge variant="outline">Relevantní {run.relevantCount}</Badge>
                    <Badge variant={run.attentionCount > 0 ? "destructive" : "secondary"}>CEO {run.attentionCount}</Badge>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">{run.summary}</p>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
