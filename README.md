# Body as a Temple

A faith-rooted nutrition and fitness app with daily quests, XP, ranks and achievements.
React + Vite. It runs either on your own machine (below) or on Vercel with accounts and sync on Supabase.

- `npm install`, then `npm run dev` to work on it, `npm test` to check the logic
- `vercel deploy` makes a preview; `vercel deploy --prod` updates the live site
- `src/lib/game.js` quests, XP, ranks, achievements. `src/lib/body.js` calorie and protein targets. `src/lib/foods.js` built-in foods
- `src/views/Session.jsx` guided workout. `src/views/FoodLog.jsx` food log. `api/food.js` packaged foods and barcodes (Open Food Facts)
- User data is one JSON document per person in `user_data`, so new fields need no database change. Schema: `supabase/schema.sql`
- `legacy/` is the original single-page version

## Self-hosted

One container (`server/`) serves the app and handles accounts, sync, photos, messages and reminders, using a PostgreSQL database.

- Update it: `npm run deploy:home -- user@host` (or put `user@host` in `.env.home-host`). Pushing to GitHub doesn't update it.
- Settings on the server, in `~/apps/body-as-a-temple/deploy/.env`: `DATABASE_URL`, `APP_ORIGIN` (the https address), `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`
- The database needs a login role plus `create role body_temple_user nologin; grant body_temple_user to <login>;`. Tables are created on first start from `server/schema.sql`.
- Secure address for your own devices: `sudo tailscale serve --bg 3700`
- Forgotten password: `docker exec -it body-as-a-temple node server/reset-password.js someone@example.com`
- `src/lib/home.js` stands in for the Supabase client when built with `npm run build:home`
- Server tests: set `TEST_DATABASE_URL` to an empty database, then `npm test`
