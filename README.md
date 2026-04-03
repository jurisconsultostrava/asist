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

## Licence

MIT
