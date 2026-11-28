import { setFlash } from './locals.js'

/**
 * Lets signed-in users through and sends everyone else to the login page.
 *
 * @type {import('express').RequestHandler}
 */
export function requireAuth (req, res, next) {
  if (req.session.user) {
    return next()
  }

  setFlash(req, 'info', 'Log in to continue')
  res.redirect('/login')
}
