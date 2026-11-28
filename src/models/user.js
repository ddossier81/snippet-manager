import bcrypt from 'bcrypt'
import mongoose from 'mongoose'

const SALT_ROUNDS = 12

export const USERNAME_MAX_LENGTH = 50
export const PASSWORD_MIN_LENGTH = 8
// bcrypt only looks at the first 72 bytes, so longer passwords add nothing.
export const PASSWORD_MAX_LENGTH = 72

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    maxlength: USERNAME_MAX_LENGTH
  },
  passwordHash: {
    type: String,
    required: true
  }
}, {
  timestamps: true
})

/**
 * Creates a user with a hashed password.
 *
 * @param {string} username - Unique username.
 * @param {string} password - Plain-text password.
 * @returns {Promise<import('mongoose').Document>} the saved user
 * @throws a MongoDB duplicate key error (code 11000) if the username is taken
 */
userSchema.statics.register = async function (username, password) {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS)

  return this.create({ username, passwordHash })
}

/**
 * Looks up a user and verifies the password.
 *
 * @param {string} username - Username.
 * @param {string} password - Plain-text password.
 * @returns {Promise<import('mongoose').Document|null>} the user, or null if the credentials are wrong
 */
userSchema.statics.authenticate = async function (username, password) {
  const user = await this.findOne({ username })

  if (!user) {
    return null
  }

  return await bcrypt.compare(password, user.passwordHash) ? user : null
}

export const User = mongoose.model('User', userSchema)
