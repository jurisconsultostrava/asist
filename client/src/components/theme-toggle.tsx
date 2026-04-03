import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const initial = window.matchMedia("(prefers-color-scheme: dark)").matches;
    setDark(document.documentElement.classList.contains("dark") || initial);
    document.documentElement.classList.toggle("dark", document.documentElement.classList.contains("dark") || initial);
  }, []);

  return (
    <Button
      variant="outline"
      size="icon"
      onClick={() => {
        const next = !dark;
        setDark(next);
        document.documentElement.classList.toggle("dark", next);
      }}
      aria-label="Přepnout motiv"
      data-testid="button-theme-toggle"
    >
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </Button>
  );
}
