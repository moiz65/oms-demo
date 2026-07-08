import { verifyAccessToken } from '../utils/jwt.js'
import { findUserById } from '../models/user.model.js'
import { ApiError } from '../utils/response.js'

export async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization
    if (!header?.startsWith('Bearer ')) {
      throw new ApiError(401, 'Authentication required')
    }

    const token = header.slice(7)
    let decoded
    try {
      decoded = verifyAccessToken(token)
    } catch {
      throw new ApiError(401, 'Invalid or expired token')
    }

    const user = await findUserById(decoded.sub)
    if (!user || user.status !== 'active') {
      throw new ApiError(401, 'Invalid or inactive user')
    }

    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
    }
    next()
  } catch (err) {
    next(err)
  }
}
