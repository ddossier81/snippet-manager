import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import * as users from '../controllers/user-controller.js'
import { HttpError } from '../middleware/errors.js'

const router = Router()

// Slows down password guessing and mass sign-ups.
const credentialsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res, next) => {
    next(new HttpError(429, 'Too many attempts. Please wait a few minutes and try again.'))
  }
})

router.get('/register', users.registerForm)
router.post('/register', credentialsLimiter, users.register)
router.get('/login', users.loginForm)
router.post('/login', credentialsLimiter, users.login)
router.post('/logout', users.logout)

export default router
