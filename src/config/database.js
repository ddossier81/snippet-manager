import mongoose from 'mongoose'

/**
 * Opens the MongoDB connection used by all models.
 *
 * @param {string} uri - MongoDB connection string.
 * @returns {Promise<import('mongoose').Connection>} the open connection
 */
export async function connectToDatabase (uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 })
  return mongoose.connection
}

/** Closes the MongoDB connection. */
export async function disconnectFromDatabase () {
  await mongoose.disconnect()
}
