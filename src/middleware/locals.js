import { randomBytes } from 'node:crypto'

/**
 * Exposes the signed-in user, a one-time flash message and the CSRF token to
 * every view.
 *
 * @type {import('express').RequestHandler}
 */
export function viewLocals (req, res, next) {
  res.locals.user = req.session.user ?? null

  res.locals.flash = req.session.flash ?? null
  delete req.session.flash

  // Created on first use, so visitors who never see a form get no session.
  res.locals.csrfToken = () => {
    req.session.csrfToken ??= randomBytes(32).toString('hex')
    return req.session.csrfToken
  }

  next()
}

/**
 * Stores a message that is shown on the next page the user sees.
 *
 * @param {import('express').Request} req - Request.
 * @param {'success'|'error'|'info'} type - Message style.
 * @param {string} message - Message text.
 */
export function setFlash (req, type, message) {
  req.session.flash = { type, message }
}
