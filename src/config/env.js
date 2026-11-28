// Reads and validates configuration once, so the rest of the app never touches process.env.

const nodeEnv = process.env.NODE_ENV || 'development'
const isProduction = nodeEnv === 'production'

if (!process.env.MONGO_URI) {
  throw new Error('Missing MONGO_URI. Copy .env.example to .env and fill it in.')
}

if (isProduction && !process.env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET must be set in production.')
}

export const env = Object.freeze({
  nodeEnv,
  isProduction,
  port: Number.parseInt(process.env.PORT || '3000', 10),
  mongoUri: process.env.MONGO_URI,
  sessionSecret: process.env.SESSION_SECRET || 'insecure-development-secret'
})
