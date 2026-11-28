# Warda's Crunshy Granola — React Native + Expo (Android)

Offline-first business assistant for an Instagram granola shop. Port of the Kotlin/Compose app in `NierBot/Granola`.

## Run it
```bash
npm install
npx expo install --check      # confirms SDK-compatible versions
npx expo run:android          # dev build (expo-sqlite needs a native build; Expo Go also works for SQLite)
npm run typecheck
```

## Structure
```
src/
  domain/     pure business logic (money.ts, calc.ts, units.ts, types.ts) – no React, no DB
  db/         schema.ts (versioned migrations), database.ts, repo.ts (all transactions), sample.ts
  i18n/       en.ts / fr.ts / ar.ts (ported from your Kotlin table, 181 keys) + extra.ts + index.ts
  store/      zustand store + hooks (useApp, useI18n, useTheme)
  components/ ui.tsx (buttons, chips, sheets, dialogs…), Screen.tsx (header, chart)
  screens/    Home, Orders, Ledger, Stock, Packs, Promos, More, Settings, StockHistory
  navigation/ bottom tabs (Home · Orders · Profit · Stock · More) + stack
  cloud/      optional Supabase backup
supabase/schema.sql
```

## Key decisions
- **Money**: integer millimes (1 MAD = 1000), same as the Kotlin version; rounding only at price×qty÷packSize.
- **Stock safety**: deduct/restore run in one exclusive SQLite transaction, are idempotent (`stockDeducted` flag), and restore uses the order's own movement history. Editing the items of an already-deducted order reverts and re-applies the deduction atomically.
- **Snapshots**: order lines store sell/cost snapshots, so later price changes never rewrite history.
- **Languages**: EN/FR/AR switch instantly and persist in SQLite. RTL is applied with the root `direction` style (no restart needed).
- **Sample data**: seeded once on first launch only; Settings → *Clear All Data* wipes it and it is never re-seeded.

## Optional Supabase backup
1. Supabase dashboard → SQL Editor → run `supabase/schema.sql`.
2. Copy `.env.example` to `.env` and fill `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` (anon key only, never the service key).
3. Settings → Cloud Backup: sign in, then *Back up now* / *Restore from cloud*.
The app keeps working fully offline; the cloud only stores manual snapshots.
