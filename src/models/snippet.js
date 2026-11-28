import mongoose from 'mongoose'

export const LANGUAGE_MAX_LENGTH = 40
export const CODE_MAX_LENGTH = 10_000
export const MAX_TAGS = 10
export const TAG_MAX_LENGTH = 30

const snippetSchema = new mongoose.Schema({
  language: {
    type: String,
    required: true,
    trim: true,
    maxlength: LANGUAGE_MAX_LENGTH
  },
  code: {
    type: String,
    required: true,
    maxlength: CODE_MAX_LENGTH
  },
  tags: {
    type: [{ type: String, maxlength: TAG_MAX_LENGTH }],
    default: [],
    index: true,
    validate: [tags => tags.length <= MAX_TAGS, `A snippet can have at most ${MAX_TAGS} tags`]
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  }
}, {
  timestamps: true
})

/**
 * Finds snippets, newest first, optionally narrowed by tag and/or author.
 *
 * @param {object} [filters] - Filters.
 * @param {string} [filters.tag] - Only snippets with this tag.
 * @param {string|import('mongoose').Types.ObjectId} [filters.authorId] - Only snippets by this user.
 * @returns {Promise<import('mongoose').Document[]>} matching snippets with the author's username populated
 */
snippetSchema.statics.search = function ({ tag, authorId } = {}) {
  const query = {}

  if (tag) query.tags = tag
  if (authorId) query.author = authorId

  return this.find(query)
    .populate('author', 'username')
    .sort({ createdAt: -1 })
}

/**
 * @param {string} userId - Id of a user.
 * @returns {boolean} whether that user wrote this snippet
 */
snippetSchema.methods.isOwnedBy = function (userId) {
  return Boolean(userId) && this.author.equals(userId)
}

export const Snippet = mongoose.model('Snippet', snippetSchema)
