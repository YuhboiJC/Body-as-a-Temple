# Body as a Temple

A faith-rooted nutrition and fitness app with daily quests, XP, ranks and achievements.
React + Vite, hosted on Vercel, with accounts and sync on Supabase.

- `npm install`, then `npm run dev` to work on it, `npm test` to check the logic
- `vercel deploy` makes a preview; `vercel deploy --prod` updates the live site
- `src/lib/game.js` quests, XP, ranks, achievements. `src/lib/body.js` calorie and protein targets. `src/lib/foods.js` built-in foods
- `src/views/Session.jsx` guided workout. `src/views/FoodLog.jsx` food log. `api/food.js` packaged foods and barcodes (Open Food Facts)
- User data is one JSON document per person in `user_data`, so new fields need no database change. Schema: `supabase/schema.sql`
- `legacy/` is the original single-page version
