import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background">
      <Card className="mx-4 w-full max-w-md">
        <CardContent className="pt-6">
          <div className="mb-4 flex gap-2">
            <AlertCircle className="h-8 w-8 text-destructive" />
            <h1 className="text-xl font-semibold text-foreground">Stránka nebyla nalezena</h1>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Požadovaná stránka v aplikaci neexistuje nebo nebyla zatím vytvořena.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
