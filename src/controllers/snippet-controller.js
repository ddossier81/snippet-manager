import { isValidObjectId } from 'mongoose'
import { HttpError } from '../middleware/errors.js'
import { setFlash } from '../middleware/locals.js'
import { Snippet } from '../models/snippet.js'
import { User } from '../models/user.js'
import { asString, parseTags, validateSnippet } from '../utils/validation.js'

/**
 * Reads the snippet fields out of a submitted form.
 *
 * @param {object} body - Parsed form body.
 * @returns {{language: string, code: string, tags: string[]}} cleaned-up fields
 */
function readSnippetForm (body) {
  return {
    language: asString(body.language).trim(),
    code: asString(body.code).trim(),
    tags: parseTags(body.tags)
  }
}

/**
 * Loads the snippet named by `:id` and makes sure it belongs to the signed-in
 * user. Runs before every handler that edits or deletes a snippet.
 *
 * @type {import('express').RequestHandler}
 */
export async function loadOwnSnippet (req, res, next) {
  const { id } = req.params
  const snippet = isValidObjectId(id) ? await Snippet.findById(id) : null

  if (!snippet) {
    throw new HttpError(404, 'The snippet could not be found.')
  }
  if (!snippet.isOwnedBy(req.session.user.id)) {
    throw new HttpError(403, 'Only the author can change a snippet.')
  }

  req.snippet = snippet
  next()
}

/**
 * Lists all snippets, or those matching the `tag` and `user` query filters.
 *
 * @type {import('express').RequestHandler}
 */
export async function index (req, res) {
  const filters = {
    tag: asString(req.query.tag).trim().toLowerCase(),
    user: asString(req.query.user).trim()
  }
  const author = filters.user ? await User.findOne({ username: filters.user }) : null
  const unknownUser = Boolean(filters.user) && !author

  res.render('layout', {
    page: 'snippets',
    filters,
    snippets: unknownUser ? [] : await Snippet.search({ tag: filters.tag, authorId: author?._id }),
    filterMessage: unknownUser ? 'No user with that username was found.' : null
  })
}

/**
 * Shows the form for a new snippet.
 *
 * @type {import('express').RequestHandler}
 */
export function newForm (req, res) {
  res.render('layout', { page: 'snippet-form', snippet: null })
}

/**
 * Creates a snippet owned by the signed-in user.
 *
 * @type {import('express').RequestHandler}
 */
export async function create (req, res) {
  const fields = readSnippetForm(req.body)
  const error = validateSnippet(fields)

  if (error) {
    setFlash(req, 'error', error)
    return res.redirect('/snippets/new')
  }

  await Snippet.create({ ...fields, author: req.session.user.id })

  setFlash(req, 'success', 'Added snippet!')
  res.redirect('/snippets')
}

/**
 * Shows the edit form for a snippet.
 *
 * @type {import('express').RequestHandler}
 */
export function editForm (req, res) {
  res.render('layout', { page: 'snippet-form', snippet: req.snippet })
}

/**
 * Saves changes to a snippet.
 *
 * @type {import('express').RequestHandler}
 */
export async function update (req, res) {
  const fields = readSnippetForm(req.body)
  const error = validateSnippet(fields)

  if (error) {
    setFlash(req, 'error', error)
    return res.redirect(`/snippets/${req.snippet.id}/edit`)
  }

  await req.snippet.set(fields).save()

  setFlash(req, 'success', 'Saved changes!')
  res.redirect('/snippets')
}

/**
 * Deletes a snippet.
 *
 * @type {import('express').RequestHandler}
 */
export async function destroy (req, res) {
  await req.snippet.deleteOne()

  setFlash(req, 'success', 'Deleted snippet!')
  res.redirect('/snippets')
}
