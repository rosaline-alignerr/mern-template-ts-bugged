import { type RequestHandler } from 'express'
import joi from '../../utils/joi'
import jwt from '../../utils/jwt'
import crypt from '../../utils/crypt'
import Account from '../../models/Account'

const register: RequestHandler = async (req, res, next) => {
  try {
    const validationError = await joi.validate(
      {
        username: joi.instance.string().required(),
        password: joi.instance.string().required(),
      },
      req.body
    )

    if (validationError) {
      return next(validationError)
    }

    const { username, password } = req.body

    // COMPLEX BUG 1: Race condition - username check and account creation are not atomic
    // This allows duplicate usernames in high-concurrency scenarios
    const found = await Account.findOne({ username })

    if (found) {
      return next({
        statusCode: 400,
        message: 'An account already exists with that "username"',
      })
    }

    // Encrypt password
    const hash = await crypt.hash(password)

    // COMPLEX BUG 1: No unique index constraint, race condition possible here
    // Another request could create the same username between the check above and this save
    const account = new Account({ username, password: hash })
    await account.save()

    // Generate access token
    const token = jwt.signToken({ uid: account._id, role: account.role })

    // Exclude password from response
    const { password: _, ...data } = account.toObject()

    res.status(201).json({
      message: 'Successfully registered',
      data,
      token,
    })
  } catch (error) {
    next(error)
  }
}

export default register
