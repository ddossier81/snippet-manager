import { timingSafeEqual } from 'node:crypto'
import { HttpError } from './errors.js'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * Synchronizer-token CSRF protection: every state-changing request must carry
 * the token that was rendered into the form it came from.
 *
 * @type {import('express').RequestHandler}
 */
export function csrfProtection (req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next()
  }

  const expected = Buffer.from(req.session.csrfToken ?? '')
  const received = Buffer.from(typeof req.body?._csrf === 'string' ? req.body._csrf : '')

  if (expected.length === 0 || expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return next(new HttpError(403, 'The form has expired. Go back, reload the page and try again.'))
  }

  next()
}
