import { Router } from 'express'
import * as snippets from '../controllers/snippet-controller.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

router.get('/', snippets.index)
router.get('/new', requireAuth, snippets.newForm)
router.post('/', requireAuth, snippets.create)

// Changing a snippet requires a session and ownership of that snippet.
const ownSnippet = [requireAuth, snippets.loadOwnSnippet]

router.get('/:id/edit', ownSnippet, snippets.editForm)
router.post('/:id', ownSnippet, snippets.update)
router.post('/:id/delete', ownSnippet, snippets.destroy)

export default router
