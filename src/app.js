import { fileURLToPath } from 'node:url'
import express from 'express'
import session from 'express-session'
import helmet from 'helmet'
import morgan from 'morgan'
import { csrfProtection } from './middleware/csrf.js'
import { errorHandler, notFound } from './middleware/errors.js'
import { viewLocals } from './middleware/locals.js'
import snippetRoutes from './routes/snippet-routes.js'
import userRoutes from './routes/user-routes.js'

const ONE_HOUR_MS = 60 * 60 * 1000

/**
 * Builds the Express application.
 *
 * @param {object} options - Options.
 * @param {string} options.sessionSecret - Secret used to sign the session cookie.
 * @param {import('express-session').Store} [options.sessionStore] - Session store; in-memory if omitted.
 * @param {boolean} [options.isProduction] - Enables secure cookies and proxy support.
 * @param {boolean} [options.logRequests] - Whether to log HTTP requests.
 * @returns {import('express').Express} the app
 */
export function createApp ({ sessionSecret, sessionStore, isProduction = false, logRequests = true }) {
  const app = express()

  app.set('view engine', 'ejs')
  app.set('views', fileURLToPath(new URL('../views', import.meta.url)))

  if (isProduction) {
    // Needed for secure cookies and correct client IPs behind a reverse proxy.
    app.set('trust proxy', 1)
  }

  app.use(helmet())
  if (logRequests) {
    app.use(morgan(isProduction ? 'combined' : 'dev'))
  }
  app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))))
  app.use(express.urlencoded({ extended: false, limit: '50kb' }))

  app.use(session({
    name: 'snippet.sid',
    secret: sessionSecret,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProduction,
      maxAge: ONE_HOUR_MS
    }
  }))
  app.use(viewLocals)
  app.use(csrfProtection)

  app.get('/', (req, res) => res.redirect('/snippets'))
  app.use('/snippets', snippetRoutes)
  app.use('/', userRoutes)

  app.use(notFound)
  app.use(errorHandler)

  return app
}
