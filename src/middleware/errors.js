const TITLES = {
  403: 'Forbidden',
  404: 'Not Found',
  429: 'Too Many Requests',
  500: 'Internal Server Error'
}

/** An error that should be shown to the user with a specific HTTP status. */
export class HttpError extends Error {
  /**
   * @param {number} status - HTTP status code.
   * @param {string} message - Message that is safe to show to the user.
   */
  constructor (status, message) {
    super(message)
    this.status = status
  }
}

/**
 * Turns unmatched requests into a 404 error.
 *
 * @type {import('express').RequestHandler}
 */
export function notFound (req, res, next) {
  next(new HttpError(404, 'The page or snippet could not be found.'))
}

/**
 * Renders the error page. Details of unexpected errors are logged, never shown.
 *
 * @type {import('express').ErrorRequestHandler}
 */
export function errorHandler (error, req, res, next) {
  if (res.headersSent) {
    return next(error)
  }

  const isExpected = error instanceof HttpError
  const status = isExpected ? error.status : 500

  if (!isExpected) {
    console.error(error)
  }

  res.status(status).render('layout', {
    page: 'error',
    status,
    title: TITLES[status] ?? 'Error',
    message: isExpected ? error.message : 'Something went wrong on the server.'
  })
}
