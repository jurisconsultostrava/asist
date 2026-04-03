import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

const schema = z.object({
  categories: z.string(),
  highPriorityTriggers: z.string(),
  highPrioritySenders: z.string(),
  ignoredDomains: z.string(),
  ignoredSubjectKeywords: z.string(),
  scanQueries: z.string(),
});

type Config = {
  categories: string[];
  highPriorityTriggers: string[];
  highPrioritySenders: string[];
  ignoredDomains: string[];
  ignoredSubjectKeywords: string[];
  scanQueries: string[];
};

export default function SettingsPage() {
  const { toast } = useToast();
  const configQuery = useQuery<Config>({ queryKey: ["/api/config"] });
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      categories: "",
      highPriorityTriggers: "",
      highPrioritySenders: "",
      ignoredDomains: "",
      ignoredSubjectKeywords: "",
      scanQueries: "",
    },
  });

  useEffect(() => {
    if (configQuery.data) {
      form.reset({
        categories: configQuery.data.categories.join("\n"),
        highPriorityTriggers: configQuery.data.highPriorityTriggers.join("\n"),
        highPrioritySenders: configQuery.data.highPrioritySenders.join("\n"),
        ignoredDomains: configQuery.data.ignoredDomains.join("\n"),
        ignoredSubjectKeywords: configQuery.data.ignoredSubjectKeywords.join("\n"),
        scanQueries: configQuery.data.scanQueries.join("\n"),
      });
    }
  }, [configQuery.data, form]);

  const mutation = useMutation({
    mutationFn: async (values: z.infer<typeof schema>) => {
      const payload = {
        categories: values.categories.split("\n").map((v) => v.trim()).filter(Boolean),
        highPriorityTriggers: values.highPriorityTriggers.split("\n").map((v) => v.trim()).filter(Boolean),
        highPrioritySenders: values.highPrioritySenders.split("\n").map((v) => v.trim()).filter(Boolean),
        ignoredDomains: values.ignoredDomains.split("\n").map((v) => v.trim()).filter(Boolean),
        ignoredSubjectKeywords: values.ignoredSubjectKeywords.split("\n").map((v) => v.trim()).filter(Boolean),
        scanQueries: values.scanQueries.split("\n").map((v) => v.trim()),
      };
      const res = await apiRequest("POST", "/api/config", payload);
      return res.json();
    },
    onSuccess: () => {
      configQuery.refetch();
      toast({ title: "Pravidla uložena", description: "Nastavení ruční kontroly bylo aktualizováno." });
    },
    onError: (error: any) => {
      toast({ title: "Uložení selhalo", description: error.message, variant: "destructive" });
    },
  });

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 py-6 md:px-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-semibold">Nastavení pravidel</CardTitle>
          <CardDescription>Úprava kategorií, prioritních triggerů, ignorovaných domén a dotazů pro ruční kontrolu schránky.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((values) => mutation.mutate(values))} className="grid gap-5 md:grid-cols-2">
              {[
                ["categories", "Kategorie"],
                ["highPriorityTriggers", "High priority triggery"],
                ["highPrioritySenders", "High priority odesílatelé"],
                ["ignoredDomains", "Ignorované domény"],
                ["ignoredSubjectKeywords", "Ignorovaná klíčová slova v předmětu"],
                ["scanQueries", "Vyhledávací dotazy pro Outlook"],
              ].map(([name, label]) => (
                <FormField
                  key={name}
                  control={form.control}
                  name={name as keyof z.infer<typeof schema>}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{label}</FormLabel>
                      <FormControl>
                        <Textarea {...field} rows={8} data-testid={`textarea-${name}`} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ))}
              <div className="md:col-span-2">
                <Button type="submit" disabled={mutation.isPending} data-testid="button-save-settings">
                  Uložit pravidla
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
