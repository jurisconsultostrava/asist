# Legal Mailbox App

Full-stack aplikace: React (Vite) + Express, SQLite přes Drizzle ORM.

## Požadavky

- Node.js 20+ (doporučeno)
- npm

## Lokální vývoj

```bash
npm install
npm run db:push
npm run dev
```

Aplikace běží na [http://localhost:5000](http://localhost:5000) (nebo na portu z `PORT`).

## Skripty

| Příkaz | Popis |
|--------|--------|
| `npm run dev` | Vývojový server (Vite + Express) |
| `npm run build` | Produkční build |
| `npm start` | Spuštění zkompilovaného serveru (`NODE_ENV=production`) |
| `npm run check` | TypeScript kontrola |
| `npm run db:push` | Aplikování schématu DB (Drizzle) |

## Prostředí

Citlivé hodnoty držte v `.env` (soubor je v `.gitignore` a do repozitáře nepatří).

## Nahrání na GitHub

Repozitář je v této složce (`git` větev `main`, jeden počáteční commit).

### Varianta A: GitHub CLI (doporučeno)

1. Přihlaste se (jednorázově, otevře prohlížeč nebo zadáte token):

   `"C:\Program Files\GitHub CLI\gh.exe" auth login`

2. V kořeni projektu vytvořte repo a nahrajte kód (zvolte `--public` nebo `--private`):

   `gh repo create legal-mailbox-app --source=. --remote=origin --push`

   Pokud repo už na GitHubu existuje jen prázdné:

   `git remote add origin https://github.com/VAS_UZIVATEL/legal-mailbox-app.git`

   `git push -u origin main`

### Varianta B: webové rozhraní

Na [github.com/new](https://github.com/new) vytvořte prázdné repo **bez** README/licence, pak v projektu:

`git remote add origin https://github.com/VAS_UZIVATEL/NAZEV_REPO.git`

`git push -u origin main`

Globální jméno a e-mail pro commity (volitelné): `git config --global user.name "..."` a `git config --global user.email "..."` — v tomto projektu je zatím jen lokální identita v `.git/config`.

## Licence

MIT
