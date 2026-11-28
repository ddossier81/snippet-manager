import { promisify } from 'node:util'
import { setFlash } from '../middleware/locals.js'
import { User } from '../models/user.js'
import { asString, validateRegistration } from '../utils/validation.js'

const DUPLICATE_KEY_ERROR = 11000

/**
 * Signs a user in. The session id is regenerated first, so an id that was
 * planted before login (session fixation) is worthless afterwards.
 *
 * @param {import('express').Request} req - Request.
 * @param {import('mongoose').Document} user - Authenticated user.
 */
async function startSession (req, user) {
  await promisify(req.session.regenerate).call(req.session)

  req.session.user = { id: user.id, username: user.username }
  setFlash(req, 'success', `Welcome, ${user.username}`)
}

/**
 * Shows the registration form.
 *
 * @type {import('express').RequestHandler}
 */
export function registerForm (req, res) {
  res.render('layout', { page: 'register' })
}

/**
 * Creates an account and signs the new user in.
 *
 * @type {import('express').RequestHandler}
 */
export async function register (req, res) {
  const form = {
    username: asString(req.body.username).trim(),
    password: asString(req.body.password),
    confirmPassword: asString(req.body.confirmPassword)
  }
  const error = validateRegistration(form)

  if (error) {
    setFlash(req, 'error', error)
    return res.redirect('/register')
  }

  try {
    const user = await User.register(form.username, form.password)

    await startSession(req, user)
    res.redirect('/snippets')
  } catch (error) {
    // The unique index is the source of truth; checking first would be a race.
    if (error.code !== DUPLICATE_KEY_ERROR) {
      throw error
    }

    setFlash(req, 'error', 'Username is already taken')
    res.redirect('/register')
  }
}

/**
 * Shows the login form.
 *
 * @type {import('express').RequestHandler}
 */
export function loginForm (req, res) {
  res.render('layout', { page: 'login' })
}

/**
 * Signs a user in if the credentials match.
 *
 * @type {import('express').RequestHandler}
 */
export async function login (req, res) {
  const username = asString(req.body.username).trim()
  const password = asString(req.body.password)
  const user = username && password ? await User.authenticate(username, password) : null

  if (!user) {
    // Same message for unknown users and wrong passwords, so usernames cannot be probed.
    setFlash(req, 'error', 'Wrong username or password')
    return res.redirect('/login')
  }

  await startSession(req, user)
  res.redirect('/snippets')
}

/**
 * Signs the user out.
 *
 * @type {import('express').RequestHandler}
 */
export async function logout (req, res) {
  const username = req.session.user?.username

  await promisify(req.session.regenerate).call(req.session)

  if (username) {
    setFlash(req, 'info', `Goodbye, ${username}!`)
  }
  res.redirect('/snippets')
}
