import bcrypt from 'bcryptjs'
import { ApiError } from '../utils/response.js'
import { signAccessToken } from '../utils/jwt.js'
import {
  findUserByEmail,
  findUserById,
  updateLastLogin,
  toPublicUser,
} from '../models/user.model.js'

export async function login(email, password) {
  if (!email || !password) {
    throw new ApiError(400, 'Email and password are required')
  }

  const user = await findUserByEmail(email.trim())
  if (!user) {
    throw new ApiError(401, 'Invalid email or password')
  }

  if (user.status !== 'active') {
    throw new ApiError(403, 'Account is inactive')
  }

  const valid = await bcrypt.compare(password, user.password_hash)
  if (!valid) {
    throw new ApiError(401, 'Invalid email or password')
  }

  await updateLastLogin(user.id)
  const refreshed = await findUserById(user.id)

  const token = signAccessToken({
    sub: refreshed.id,
    email: refreshed.email,
    role: refreshed.role,
  })

  return {
    token,
    user: toPublicUser(refreshed),
  }
}

export async function getProfile(userId) {
  const user = await findUserById(userId)
  if (!user) {
    throw new ApiError(404, 'User not found')
  }
  return toPublicUser(user)
}
