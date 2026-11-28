import { CODE_MAX_LENGTH, LANGUAGE_MAX_LENGTH, MAX_TAGS, TAG_MAX_LENGTH } from '../models/snippet.js'
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, USERNAME_MAX_LENGTH } from '../models/user.js'

/**
 * Returns a form or query value as a string. Express parses repeated and
 * bracketed parameters into arrays and objects; those are treated as empty so
 * they can never reach a database query.
 *
 * @param {unknown} value - Raw value from req.body or req.query.
 * @returns {string} the value, or an empty string
 */
export function asString (value) {
  return typeof value === 'string' ? value : ''
}

/**
 * Turns "JavaScript, express,, Express" into ['javascript', 'express'].
 *
 * @param {unknown} input - Comma-separated tags.
 * @returns {string[]} unique, lower-case tags
 */
export function parseTags (input) {
  const tags = asString(input)
    .split(',')
    .map(tag => tag.trim().toLowerCase().slice(0, TAG_MAX_LENGTH))
    .filter(Boolean)

  return [...new Set(tags)].slice(0, MAX_TAGS)
}

/**
 * @param {object} snippet - Snippet fields.
 * @param {string} snippet.language - Programming language.
 * @param {string} snippet.code - Snippet body.
 * @returns {string|null} an error message, or null if the input is valid
 */
export function validateSnippet ({ language, code }) {
  if (!language || !code) {
    return 'Language and code are required'
  }
  if (language.length > LANGUAGE_MAX_LENGTH) {
    return `Language cannot be longer than ${LANGUAGE_MAX_LENGTH} characters`
  }
  if (code.length > CODE_MAX_LENGTH) {
    return `Code cannot be longer than ${CODE_MAX_LENGTH} characters`
  }
  return null
}

/**
 * @param {object} form - Registration form fields.
 * @param {string} form.username - Chosen username.
 * @param {string} form.password - Chosen password.
 * @param {string} form.confirmPassword - Repeated password.
 * @returns {string|null} an error message, or null if the input is valid
 */
export function validateRegistration ({ username, password, confirmPassword }) {
  if (!username || !password || !confirmPassword) {
    return 'Username, password and repeated password are required'
  }
  if (username.length > USERNAME_MAX_LENGTH) {
    return `Username cannot be longer than ${USERNAME_MAX_LENGTH} characters`
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters`
  }
  if (Buffer.byteLength(password) > PASSWORD_MAX_LENGTH) {
    return `Password cannot be longer than ${PASSWORD_MAX_LENGTH} bytes`
  }
  if (password !== confirmPassword) {
    return 'Passwords do not match'
  }
  return null
}
