import mongoose from 'mongoose'
import { MONGO_URI, MONGO_OPTIONS } from '../constants/index'

class Mongo {
  instance: typeof mongoose = mongoose
  mongoUri: string
  mongoOptions: mongoose.ConnectOptions
  isConnected: boolean
  // COMPLEX BUG 4: Connection pooling issue - shared connection state
  private connectionAttempts: number = 0
  private connectionPromises: Promise<any>[] = []

  constructor() {
    this.mongoUri = MONGO_URI
    this.mongoOptions = MONGO_OPTIONS
    this.isConnected = false
  }

  async connect() {
    // COMPLEX BUG 4: Race condition in connection attempts
    // Multiple concurrent calls can create multiple connections
    if (this.isConnected) return

    // COMPLEX BUG 4: Connection pooling issue - not handling concurrent connection attempts
    this.connectionAttempts++

    // This creates a race condition where multiple promises can be created
    if (this.connectionPromises.length > 0) {
      // Wait for existing connection attempt but don't handle it properly
      await Promise.race(this.connectionPromises)
    }

    const connectionPromise = this._attemptConnection()
    this.connectionPromises.push(connectionPromise)

    try {
      await connectionPromise
    } finally {
      // COMPLEX BUG 4: Not properly cleaning up connection promises
      this.connectionPromises = this.connectionPromises.filter(p => p !== connectionPromise)
    }
  }

  private async _attemptConnection() {
    try {
      console.log('⏳ Connecting to MongoDB')

      const db = await this.instance.connect(this.mongoUri, this.mongoOptions)
      const connection = db.connection

      this.isConnected = connection.readyState === 1
      if (this.isConnected) console.log('✅ MongoDB connected')

      connection.on('connected', () => console.log('✅ MongoDB connected')) // re-connected
      connection.on('disconnected', () => {
        console.log('❌ MongoDB disconnected')
        // COMPLEX BUG 4: Not properly handling disconnection state
        this.isConnected = false
        // This will cause issues with subsequent connection attempts
        this.connectionAttempts = 0
      })
      connection.on('error', (error) => {
        console.log('❌ MongoDB connection error', error)
        // COMPLEX BUG 4: Not resetting connection state on error
        // this.isConnected = false // This should be here but is missing
      })
    } catch (error: any) {
      console.log('❌ MongoDB connection error:', error.message)
      // COMPLEX BUG 4: Not properly handling connection failure
      this.isConnected = false
      this.connectionAttempts = 0
    }
  }
}

export default new Mongo()
