# Snippet Manager

> Save, tag and browse code snippets. A server-rendered CRUD application with user accounts,
> built with Express, MongoDB and EJS.

![List of snippets with tags, edit and delete buttons](docs/screenshot.png)

Anyone can browse and filter the snippet library; registered users can add snippets and edit or
delete their own. The app is rendered entirely on the server and works without client-side
JavaScript.

## Features

- Create, read, update and delete code snippets with a language label and up to ten tags
- Filter by tag, by author, or both, with shareable URLs (`/snippets?tag=node&user=ada`)
- Registration, login and logout with server-side sessions stored in MongoDB
- Authorization: only the author sees the edit and delete controls, and the server enforces it
- Flash messages for feedback after redirects, dedicated error pages for 403, 404, 429 and 500
- Responsive layout

### Security

| Concern | Measure |
| --- | --- |
| Password storage | bcrypt with 12 salt rounds; the 72-byte bcrypt limit is validated |
| Session fixation | Session id is regenerated on login and logout |
| Session cookie | `HttpOnly`, `SameSite=Lax`, `Secure` in production |
| CSRF | Synchronizer token in every form, compared in constant time |
| XSS | All output is escaped by EJS; Helmet sets a Content Security Policy |
| NoSQL injection | Only string values are accepted from forms and query strings |
| Brute force | Rate limit on login and registration |
| Enumeration | Login gives the same answer for unknown users and wrong passwords |

## Tech stack

| Area | Tools |
| --- | --- |
| Server | Node.js, Express 5, EJS |
| Data | MongoDB, Mongoose, connect-mongo |
| Security | bcrypt, Helmet, express-session, express-rate-limit |
| Testing | Node test runner, SuperTest, mongodb-memory-server |
| Tooling | ESLint (neostandard), Stylelint |

## Getting started

Requires Node.js 22.22 or newer and a MongoDB database (a local server or a free
[MongoDB Atlas](https://www.mongodb.com/atlas) cluster).

```bash
npm install
cp .env.example .env    # then set MONGO_URI and SESSION_SECRET
npm run dev
```

Open <http://localhost:3000>.

| Variable | Description | Default |
| --- | --- | --- |
| `MONGO_URI` | MongoDB connection string | required |
| `SESSION_SECRET` | Secret that signs the session cookie | required in production |
| `PORT` | Port to listen on | `3000` |
| `NODE_ENV` | `production` enables secure cookies and proxy support | `development` |

| Script | What it does |
| --- | --- |
| `npm run dev` | Starts the server with `.env` loaded and restarts on changes |
| `npm start` | Starts the server (expects the variables in the environment) |
| `npm test` | Integration and unit tests |
| `npm run lint` | ESLint and Stylelint |

## Tests

```bash
npm test
```

The integration tests start the real Express app against an in-memory MongoDB and drive it over
HTTP the way a browser would: load a form, read its CSRF token, submit it with the session cookie.
They cover registration and login, the full snippet lifecycle, ownership checks, filtering, output
escaping and CSRF rejection. No database needs to be installed; the first run downloads a MongoDB
binary.

## Routes

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/snippets` | everyone | List snippets, optional `tag` and `user` filters |
| GET | `/snippets/new` | signed in | New snippet form |
| POST | `/snippets` | signed in | Create a snippet |
| GET | `/snippets/:id/edit` | author | Edit form |
| POST | `/snippets/:id` | author | Update a snippet |
| POST | `/snippets/:id/delete` | author | Delete a snippet |
| GET, POST | `/register` | everyone | Create an account |
| GET, POST | `/login` | everyone | Log in |
| POST | `/logout` | everyone | Log out |

## Project structure

```text
src/
├── server.js          # entry point: database, session store, HTTP server
├── app.js             # Express app factory (used by the server and the tests)
├── config/            # environment validation, database connection
├── controllers/       # request handlers
├── middleware/        # auth guard, CSRF, view locals and flash, error handling
├── models/            # Mongoose schemas: User, Snippet
├── routes/            # route tables
└── utils/             # input validation
views/                 # EJS templates
public/css/            # stylesheets
test/                  # integration and unit tests
```

## Limitations

- HTML forms can only send GET and POST, so updates and deletes are POST routes rather than
  PUT and DELETE.
- Snippets are shown without syntax highlighting.
- The list is not paginated.
