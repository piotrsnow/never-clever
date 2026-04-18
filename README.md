# never clever

A small Human-Benchmark-style brain games site, built with Next.js 14, NextAuth and MongoDB.

Three games:

- **Verbal Memory** – Words flash one by one, mark each as `SEEN` or `NEW`. Three lives.
- **Number Memory** – A number flashes for a few seconds. Type it back. Each level adds a digit.
- **Chimp Test** – Numbers `1..N` appear on a 10x5 grid. After your first click the rest disappear; tap them in order.

Logged-in users (Google OAuth or email + password) get their scores saved to MongoDB and can see global top-10 + their personal history per game.

---

## Quick start (Docker, recommended)

1. Copy the env template and fill it in:

   ```bash
   cp .env.example .env
   ```

   You need to set:
   - `MONGODB_URI` – your MongoDB connection string (Atlas works great).
   - `NEXTAUTH_SECRET` – any long random string (`openssl rand -base64 32`).
   - `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` – from Google Cloud Console.

2. Build and run:

   ```bash
   docker compose up --build
   ```

3. Open http://localhost:3000.

### Optional: run MongoDB locally too

If you don't have an external MongoDB, you can spin one up alongside the app:

```bash
docker compose --profile local-db up --build
```

Then in `.env` set `MONGODB_URI=mongodb://mongo:27017`.

---

## Local dev (without Docker)

```bash
npm install
cp .env.example .env   # fill in values
npm run dev
```

App will be on http://localhost:3000.

---

## Google OAuth setup

1. Go to https://console.cloud.google.com/apis/credentials
2. Create an OAuth client ID (type: Web application).
3. Add the authorized redirect URI:
   ```
   http://localhost:3000/api/auth/callback/google
   ```
   (For production, add your real domain too.)
4. Copy the Client ID and Client Secret into `.env`.

---

## Project layout

```
app/
  api/
    auth/[...nextauth]/route.js   NextAuth handler
    register/route.js              Email/password registration (bcrypt)
    scores/route.js                GET top/me, POST save
  games/
    verbal-memory/page.js
    number-memory/page.js
    chimp-test/page.js
  login/page.js
  register/page.js
  profile/page.js
  layout.js
  page.js                          Home (3 game cards)
components/
  Navbar.js
  GameCard.js
  ScoreBoard.js
  Providers.js
  games/GameLayout.js
lib/
  mongodb.js                       MongoClient singleton
  auth.js                          NextAuth config
  words.js                         Verbal Memory dictionary
  saveScore.js                     Tiny client helper
Dockerfile
docker-compose.yml
```

## Data model

MongoDB database: `never_clever` (overridable via `MONGODB_DB`).

- `users`
  ```
  { _id, email, name, image?, provider: 'google' | 'credentials',
    passwordHash?, createdAt, lastLoginAt? }
  ```
- `scores`
  ```
  { _id, userId (ObjectId), userEmail, userName?,
    game: 'verbal' | 'number' | 'chimp', score: Number, createdAt: Date }
  ```

Indexes are created on first DB call: `users.email` (unique), `scores.{game,score}`, `scores.{userId,game,createdAt}`.

## Scripts

- `npm run dev` – dev server
- `npm run build` – production build
- `npm run start` – run production build
