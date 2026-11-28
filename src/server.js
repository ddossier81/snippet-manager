import MongoStore from 'connect-mongo'
import { createApp } from './app.js'
import { connectToDatabase, disconnectFromDatabase } from './config/database.js'
import { env } from './config/env.js'

const connection = await connectToDatabase(env.mongoUri)

const app = createApp({
  sessionSecret: env.sessionSecret,
  // Sessions live in MongoDB, so they survive restarts and work across instances.
  sessionStore: MongoStore.create({ client: connection.getClient() }),
  isProduction: env.isProduction
})

const server = app.listen(env.port, () => {
  console.log(`Snippet Manager listening on http://localhost:${env.port}`)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(async () => {
      await disconnectFromDatabase()
      process.exit(0)
    })
  })
}
