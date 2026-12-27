# Social App Auth

**Live demo:** https://monitacodes.github.io/social-media-auth/

A REST API for a small social network: people register, log in, write posts, and
publish them. Built with Express 5, Mongoose 9, and MongoDB.

Reading is open to anybody. Writing needs an account, and you can only change
your own posts and profile.

## Requirements

- Node.js 18 or newer
- A MongoDB database — a local server or a free [Atlas](https://cloud.mongodb.com) cluster

## Running it

```bash
npm install
cp .env.example .env     # fill in MONGODB_URL and JWT_SECRET
npm run seed             # optional: two sample users and two posts
npm run dev
```

You should see:

```text
Database connection established ✅
Social Media App is running on http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` | Start with nodemon, restarting on file changes |
| `npm start` | Start once, without the watcher |
| `npm run seed` | Wipe the database and insert sample data |

### Environment variables

| Variable | Purpose |
|---|---|
| `PORT` | Port to listen on (defaults to `3000`) |
| `MONGODB_URL` | MongoDB connection string; the path segment is the database name |
| `JWT_SECRET` | Key used to sign login tokens — `openssl rand -base64 32` makes a good one |

`.env` is gitignored. Changing `JWT_SECRET` signs everybody out, because it
invalidates tokens that were already issued.

## Trying it

Register, then use the token that comes back:

```bash
# 1. Register — the response includes a token, so this also signs you in
curl -X POST http://localhost:3000/users \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ada Lovelace","email":"ada@example.com","password":"password123"}'

TOKEN='paste-the-token-here'

# 2. Write a post — no author field; the token says who you are
curl -X POST http://localhost:3000/posts \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"content":"A post that is comfortably over thirty characters long."}'

# 3. Publish it — new posts start as drafts
curl -X POST http://localhost:3000/posts/PASTE_POST_ID/publish \
  -H "Authorization: Bearer $TOKEN"

# 4. Read the feed — no token needed for anything you only read
curl http://localhost:3000/posts/feed
```

Coming back later, swap your email and password for a fresh token:

```bash
curl -X POST http://localhost:3000/users/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"ada@example.com","password":"password123"}'
```

`npm run seed` creates Ada and Alan, both with the password `password123`.

### With Postman

Import `postman/social-media-app.postman_collection.json` and run it top to
bottom in the Collection Runner. Registering saves the token into a collection
variable, and later requests reuse it, so the order within each folder matters.
The only setting that matters is `baseUrl`, which defaults to
`http://localhost:3000`.

## Endpoints

🔑 needs a token · 🔒 needs a token **and** the record must be yours, or `403`.
Everything unmarked is open.

### Users

| Method | Path | Notes |
|---|---|---|
| `POST` | `/users` | Register. `201` with the new user and a token |
| `POST` | `/users/login` | Email and password in, token out |
| `GET` | `/users` | `?q=` search · `?page=` `?limit=` · `?sort=newest\|oldest\|name` |
| `GET` | `/users/top` | Authors ranked by published post count |
| `GET` | `/users/:id` | One person |
| `GET` | `/users/:id/posts` | Their posts · `?status=draft` to narrow |
| `GET` | `/users/:id/stats` | Published, draft, and total counts |
| `PATCH` | `/users/:id` | 🔒 name and bio |
| `PATCH` | `/users/:id/email` | 🔒 email, with its own duplicate error |
| `DELETE` | `/users/:id` | 🔒 also deletes that person's posts |

### Posts

| Method | Path | Notes |
|---|---|---|
| `GET` | `/posts` | `?userId=` `?status=` `?q=` `?page=` `?limit=` `?sort=` — all combine |
| `GET` | `/posts/feed` | Published only, most recently published first |
| `GET` | `/posts/random` | One published post at random. `404` if none |
| `GET` | `/posts/:id` | Author expanded to name and email |
| `GET` | `/posts/:id/related` | More from the same author |
| `POST` | `/posts` | 🔑 the author is the token holder; starts as a draft |
| `PATCH` | `/posts/:id` | 🔒 content only |
| `POST` | `/posts/:id/publish` | 🔒 `409` if already published |
| `POST` | `/posts/:id/unpublish` | 🔒 `409` if already a draft |
| `DELETE` | `/posts/:id` | 🔒 |

### Search and stats

| Method | Path | Notes |
|---|---|---|
| `GET` | `/search?q=` | People and posts in one call. `?limit=` caps each list (default 5, max 25) |
| `GET` | `/stats` | Platform summary: users, post counts, posts this week |
| `GET` | `/` | App name and time — a liveness check |

## The data

**User** — `name` (3–50 characters), `email` (unique, lowercased),
`bio` (optional, ≤200), `password` (≥8 characters, stored as a bcrypt hash and
never returned), plus `createdAt` and `updatedAt`.

**Post** — `content` (30–1000 characters), `author` → User,
`status` (`draft` | `published`), `publishedAt`, plus timestamps.

New posts start as drafts; publishing is what puts one in the feed. Deleting a
user deletes their posts too.

## How authentication works

Registering or logging in returns a JSON Web Token. Send it back on any request
that writes:

```text
Authorization: Bearer <token>
```

Tokens last one hour. Two separate checks stand in front of a write:
`middleware/authenticate.js` works out *who* is asking and puts them on
`req.user`, and `utils/require-owner.js` decides whether the record is *theirs*.
A missing or bad token is a `401`; a valid token for somebody else's record is a
`403`.

Passwords are hashed by a `pre('save')` hook in `models/user.model.js` and are
left out of every response.

## Responses

Single records come back under `data`, usually with a `message`. Lists add
`pageInfo` with `page`, `limit`, `total`, `totalPages`, `hasNextPage`, and
`hasPreviousPage`.

Errors are always JSON:

| Status | When |
|---|---|
| `400` | Failed validation, a duplicate email, a malformed id |
| `401` | No token, a bad or expired one, or wrong login credentials |
| `403` | Signed in, but the record is somebody else's |
| `404` | No such record, or no route matched |
| `409` | The record exists, but not in the state the request assumed |
| `500` | An unexpected fault; the real error is logged server-side |

## Layout

```text
index.js              Creates the app, mounts routers, connects, listens
config/database.js    Opening and closing the connection
models/               Mongoose schemas — the shape and rules of the data
controllers/          The logic: read input, check, query, respond
routes/               Verb + path → controller, and which routes need a token
middleware/           authenticate (token → req.user) and the error handler
utils/                Paging, search, 404s, typed errors, tokens, ownership
scripts/seed.js       Sample data
postman/              A collection covering every endpoint
```

There is no try/catch in the controllers: Express 5 forwards errors thrown in an
async handler, so every failure lands in `middleware/error-handler.js`.

## License

ISC
