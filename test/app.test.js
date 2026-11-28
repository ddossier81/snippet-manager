import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, test } from 'node:test'
import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { connectToDatabase, disconnectFromDatabase } from '../src/config/database.js'
import { Snippet } from '../src/models/snippet.js'
import { User } from '../src/models/user.js'

let mongo
let app

before(async () => {
  mongo = await MongoMemoryServer.create()
  await connectToDatabase(mongo.getUri())
  await Promise.all([User.init(), Snippet.init()])
})

after(async () => {
  await disconnectFromDatabase()
  await mongo.stop()
})

beforeEach(async () => {
  await mongoose.connection.dropDatabase()
  await Promise.all([User.init(), Snippet.init()])
  // A fresh app per test resets the in-memory sessions and the rate limiter.
  app = createApp({ sessionSecret: 'test-secret', logRequests: false })
})

/**
 * Loads a page and returns the CSRF token rendered into its form.
 */
async function csrfToken (agent, path) {
  const response = await agent.get(path)
  const match = /name="_csrf" value="([0-9a-f]+)"/.exec(response.text)

  assert.ok(match, `no CSRF token found on ${path}`)
  return match[1]
}

/**
 * Submits a form the way a browser would, including its CSRF token.
 */
async function submit (agent, formPage, action, fields) {
  const _csrf = await csrfToken(agent, formPage)

  return agent.post(action).type('form').send({ ...fields, _csrf })
}

/**
 * Registers a user and returns an agent that carries the session cookie.
 */
async function signedInAgent (username) {
  const agent = request.agent(app)
  const response = await submit(agent, '/register', '/register', {
    username, password: 'correct horse', confirmPassword: 'correct horse'
  })

  assert.equal(response.status, 302)
  return agent
}

async function createSnippet (agent, fields) {
  return submit(agent, '/snippets/new', '/snippets', fields)
}

describe('accounts', () => {
  test('registering signs the user in and stores only a password hash', async () => {
    const agent = await signedInAgent('ada')
    const page = await agent.get('/snippets')
    const user = await User.findOne({ username: 'ada' })

    assert.match(page.text, /Signed in as <strong>ada<\/strong>/)
    assert.match(page.text, /Welcome, ada/)
    assert.notEqual(user.passwordHash, 'correct horse')
    assert.match(user.passwordHash, /^\$2[aby]\$/)
  })

  test('rejects duplicate usernames and mismatching passwords', async () => {
    await signedInAgent('ada')
    const visitor = request.agent(app)

    await submit(visitor, '/register', '/register', {
      username: 'ada', password: 'another password', confirmPassword: 'another password'
    })
    assert.match((await visitor.get('/register')).text, /Username is already taken/)

    await submit(visitor, '/register', '/register', {
      username: 'grace', password: 'password one', confirmPassword: 'password two'
    })
    assert.match((await visitor.get('/register')).text, /Passwords do not match/)
    assert.equal(await User.countDocuments(), 1)
  })

  test('logs in with the right password only', async () => {
    await signedInAgent('ada')
    const visitor = request.agent(app)

    await submit(visitor, '/login', '/login', { username: 'ada', password: 'wrong' })
    assert.match((await visitor.get('/login')).text, /Wrong username or password/)

    const response = await submit(visitor, '/login', '/login', { username: 'ada', password: 'correct horse' })
    assert.equal(response.headers.location, '/snippets')
    assert.match((await visitor.get('/snippets')).text, /Signed in as/)
  })

  test('issues a new session id on login', async () => {
    await signedInAgent('ada')
    const visitor = request.agent(app)
    const sessionId = (response) => /snippet\.sid=([^;]+)/.exec(response.headers['set-cookie']?.join() ?? '')?.[1]

    const before = sessionId(await visitor.get('/login'))
    const token = await csrfToken(visitor, '/login')
    const after = sessionId(await visitor.post('/login').type('form')
      .send({ username: 'ada', password: 'correct horse', _csrf: token }))

    assert.ok(before && after)
    assert.notEqual(after, before)
  })

  test('logging out ends the session', async () => {
    const agent = await signedInAgent('ada')

    await submit(agent, '/snippets', '/logout', {})

    assert.doesNotMatch((await agent.get('/snippets')).text, /Signed in as/)
    assert.equal((await agent.get('/snippets/new')).headers.location, '/login')
  })
})

describe('snippets', () => {
  test('visitors can browse but are sent to the login page when they try to add', async () => {
    assert.equal((await request(app).get('/snippets')).status, 200)
    assert.equal((await request(app).get('/snippets/new')).headers.location, '/login')
  })

  test('a signed-in user can create, edit and delete a snippet', async () => {
    const agent = await signedInAgent('ada')

    await createSnippet(agent, { language: 'JavaScript', code: 'console.log(1)', tags: 'Node, node, cli' })
    let snippet = await Snippet.findOne()
    assert.equal(snippet.language, 'JavaScript')
    assert.deepEqual([...snippet.tags], ['node', 'cli'])

    const editPage = `/snippets/${snippet.id}/edit`
    await submit(agent, editPage, `/snippets/${snippet.id}`, { language: 'JavaScript', code: 'console.log(2)', tags: '' })
    snippet = await Snippet.findOne()
    assert.equal(snippet.code, 'console.log(2)')
    assert.equal(snippet.tags.length, 0)

    await submit(agent, '/snippets', `/snippets/${snippet.id}/delete`, {})
    assert.equal(await Snippet.countDocuments(), 0)
  })

  test('code is HTML-escaped when it is displayed', async () => {
    const agent = await signedInAgent('ada')

    await createSnippet(agent, { language: 'html', code: '<script>alert(1)</script>', tags: '' })
    const page = await request(app).get('/snippets')

    assert.match(page.text, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/)
    assert.doesNotMatch(page.text, /<script>alert/)
  })

  test('rejects snippets without code', async () => {
    const agent = await signedInAgent('ada')

    await createSnippet(agent, { language: 'js', code: '   ', tags: '' })

    assert.equal(await Snippet.countDocuments(), 0)
    assert.match((await agent.get('/snippets/new')).text, /Language and code are required/)
  })

  test('only the author can edit or delete a snippet', async () => {
    const ada = await signedInAgent('ada')
    const mallory = await signedInAgent('mallory')
    await createSnippet(ada, { language: 'js', code: 'original', tags: '' })
    const { id } = await Snippet.findOne()

    assert.equal((await mallory.get(`/snippets/${id}/edit`)).status, 403)
    assert.equal((await submit(mallory, '/snippets', `/snippets/${id}`, { language: 'js', code: 'hacked' })).status, 403)
    assert.equal((await submit(mallory, '/snippets', `/snippets/${id}/delete`, {})).status, 403)
    assert.equal((await Snippet.findById(id)).code, 'original')
    assert.doesNotMatch((await mallory.get('/snippets')).text, new RegExp(`/snippets/${id}/edit`))
  })

  test('unknown and malformed snippet ids give a 404 page', async () => {
    const agent = await signedInAgent('ada')

    assert.equal((await agent.get('/snippets/not-an-id/edit')).status, 404)
    assert.equal((await agent.get(`/snippets/${new mongoose.Types.ObjectId()}/edit`)).status, 404)
    assert.equal((await agent.get('/nowhere')).status, 404)
  })

  test('filters by tag and by author', async () => {
    const ada = await signedInAgent('ada')
    const grace = await signedInAgent('grace')
    await createSnippet(ada, { language: 'js', code: 'ADA_NODE', tags: 'node' })
    await createSnippet(ada, { language: 'css', code: 'ADA_CSS', tags: 'layout' })
    await createSnippet(grace, { language: 'js', code: 'GRACE_NODE', tags: 'node' })

    const byTag = (await request(app).get('/snippets?tag=Node')).text
    assert.match(byTag, /ADA_NODE/)
    assert.match(byTag, /GRACE_NODE/)
    assert.doesNotMatch(byTag, /ADA_CSS/)

    const byUser = (await request(app).get('/snippets?user=grace')).text
    assert.match(byUser, /GRACE_NODE/)
    assert.doesNotMatch(byUser, /ADA_/)

    const both = (await request(app).get('/snippets?tag=layout&user=ada')).text
    assert.match(both, /ADA_CSS/)
    assert.doesNotMatch(both, /ADA_NODE/)

    assert.match((await request(app).get('/snippets?user=nobody')).text, /No user with that username/)
  })

  test('query operators in filters are ignored instead of reaching MongoDB', async () => {
    const ada = await signedInAgent('ada')
    await createSnippet(ada, { language: 'js', code: 'SECRET', tags: 'private' })

    const response = await request(app).get('/snippets?tag[$ne]=x&user[$ne]=x')

    assert.equal(response.status, 200)
  })
})

describe('CSRF protection', () => {
  test('rejects forms without a valid token', async () => {
    const agent = await signedInAgent('ada')

    const missing = await agent.post('/snippets').type('form').send({ language: 'js', code: 'x' })
    const forged = await agent.post('/snippets').type('form').send({ language: 'js', code: 'x', _csrf: 'f'.repeat(64) })

    assert.equal(missing.status, 403)
    assert.equal(forged.status, 403)
    assert.equal(await Snippet.countDocuments(), 0)
  })
})
