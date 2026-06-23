# Momentum — Habit Tracker (MongoDB backend)

A habit tracker with an animated, glassmorphic frontend and an Express + MongoDB
REST API. Habits and their completion history live in MongoDB; the frontend reads
and writes through the API with optimistic updates.

```
momentum-server/
├── server.js            # Express app: REST API, static hosting, first-run seeding
├── models/Habit.js      # Mongoose schema
├── public/index.html    # The single-file frontend (talks to /api)
├── .env.example         # Configuration template
└── package.json
```

## Requirements

- Node.js 18+
- A MongoDB database — either local (`mongod`) or a free MongoDB Atlas cluster

## Setup

```bash
npm install
cp .env.example .env        # then edit .env with your MongoDB URI
npm start                   # or: npm run dev  (auto-restart on changes)
```

Open http://localhost:3000.

On first run, if the database is empty, the server seeds four sample habits with
five weeks of history so the app isn't blank. Delete them and add your own.

### Configuration (`.env`)

| Variable      | Default                                    | Notes                                  |
|---------------|--------------------------------------------|----------------------------------------|
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/momentum`       | Local URI or an Atlas `mongodb+srv://` |
| `PORT`        | `3000`                                     | HTTP port                              |
| `USER_ID`     | `demo`                                     | Single-user identifier (see Auth)      |

**Atlas:** create a free cluster, add a database user, allow your IP, copy the
connection string into `MONGODB_URI`, and append the database name `/momentum`.

## API

All routes are scoped to `USER_ID`. Habits serialize with `id` (not `_id`), and
`completions` is an array of local date keys `"YYYY-MM-DD"`.

| Method   | Route                    | Body                              | Purpose                          |
|----------|--------------------------|-----------------------------------|----------------------------------|
| `GET`    | `/api/habits`            | —                                 | List habits (oldest first)       |
| `POST`   | `/api/habits`            | `{ name, emoji, color, freq }`    | Create a habit                   |
| `PUT`    | `/api/habits/:id`        | any of the above fields           | Update a habit's details         |
| `DELETE` | `/api/habits/:id`        | —                                 | Delete a habit and its history   |
| `POST`   | `/api/habits/:id/toggle` | `{ date: "YYYY-MM-DD" }`          | Toggle a completion for one date |

Example:

```bash
curl -X POST http://localhost:3000/api/habits \
  -H "Content-Type: application/json" \
  -d '{"name":"Read 20 minutes","emoji":"📚","color":"amber","freq":"Daily"}'
```

## Data model

```js
{
  name: String,            // required, max 80 chars
  emoji: String,
  color: String,           // amber | coral | violet | teal | rose | green
  freq: String,            // Daily | Weekdays | Weekly
  completions: [String],   // ["2026-06-18", "2026-06-19", ...]
  userId: String,          // "demo" until you add auth
  createdAt, updatedAt     // timestamps
}
```

Streaks are computed on the frontend from `completions`: the current streak counts
consecutive days up to today, and the best streak is the longest run on record.

## Adding authentication (next step)

The app runs in single-user mode: every query filters by a fixed `USER_ID`. To go
multi-user, authenticate the request (JWT, session, Cognito, etc.), then replace the
constant with the authenticated user's id. Every route already filters by `userId`,
so the data isolation is in place — you only need to populate it per request.

## Deploying

The Express server hosts both the API and the static frontend, so a single Node
process is all you need. Set `MONGODB_URI` (point it at Atlas in production), set
`NODE_ENV=production`, and run `npm start` behind your process manager and reverse
proxy of choice.
