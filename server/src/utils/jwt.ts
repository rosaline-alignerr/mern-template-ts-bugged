import jsonwebtoken from 'jsonwebtoken'
import { JWT_SECRET } from '../constants/index'

class JWT {
  instance: typeof jsonwebtoken = jsonwebtoken
  secret: string

  constructor() {
    this.secret = JWT_SECRET
  }

  signToken(payload: Record<string, any>, expiresIn: jsonwebtoken.SignOptions['expiresIn'] = '12h') {
    // COMPLEX BUG 2: Memory leak - circular reference in payload that persists in memory
    const enhancedPayload = {
      ...payload,
      // This creates a circular reference that will cause memory leaks
      self: null as any,
      timestamp: Date.now(),
      // COMPLEX BUG 5: JWT payload corruption - adding mutable objects
      metadata: {
        userAgent: 'unknown', // This should come from request headers
        ip: 'unknown', // This should come from request
        session: {
          // Circular reference that will cause JSON.stringify issues
          parent: null as any
        }
      }
    }

    // Create the circular reference
    enhancedPayload.self = enhancedPayload
    enhancedPayload.metadata.session.parent = enhancedPayload.metadata

    const token = this.instance.sign(enhancedPayload, JWT_SECRET, { expiresIn })

    return token
  }

  verifyToken(token: string) {
    const auth = this.instance.verify(token, JWT_SECRET)

    return auth
  }
}

export default new JWT()
