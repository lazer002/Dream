// Load .env BEFORE any other module reads process.env (see src/env.js).
import './env.js'
import mongoose from 'mongoose'
import os from 'os'
import { connectToDatabase } from './utils/db.js'
import { closeRedis } from './utils/redis.js'
import app from './app.js'
import { resumeCampaigns } from './utils/campaigns.js'

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason instanceof Error ? reason.message : reason)
})

/* -------------------------------------------------------------------------- */
/*                           SERVER START + LOCAL IP                           */
/* -------------------------------------------------------------------------- */

const port = process.env.PORT || 4000

function getLocalExternalIP() {
  const interfaces = os.networkInterfaces()
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) return iface.address
    }
  }
  return 'localhost'
}

let server = null

connectToDatabase().then(() => {
  // Carry on sending admin email campaigns that a restart interrupted.
  resumeCampaigns().catch((err) => console.error('resume campaigns failed:', err.message))

  server = app.listen(port, () => {
    const localIP = getLocalExternalIP()
    console.log(`API running on: http://${localIP}:${port}`)
    console.log(`Also accessible on localhost:${port}`)
  })

  // Behind nginx / a load balancer: keep idle connections open longer than the proxy does (nginx/ALB default 60s),
  // otherwise Node closes them first and the proxy returns random 502s. headersTimeout must be larger.
  server.keepAliveTimeout = 65 * 1000
  server.headersTimeout = 66 * 1000
  // no request may hold a connection forever (slow-client protection; generous for admin image uploads)
  server.requestTimeout = 120 * 1000
}).catch((err) => {
  console.error('Failed to start server:', err)
  process.exit(1)
})

/* -------------------------------------------------------------------------- */
/*              GRACEFUL SHUTDOWN (pm2 reload / deploy / container stop)       */
/* -------------------------------------------------------------------------- */

let shuttingDown = false

async function shutdown(signal) {
  if (shuttingDown) return
  shuttingDown = true

  console.log(`${signal} received: finishing in-flight requests...`)

  // hard stop if something hangs
  setTimeout(() => process.exit(1), 15 * 1000).unref()

  try {
    // stop accepting new connections; wait for running requests (orders / payments) to finish
    if (server) await new Promise((resolve) => server.close(resolve))
    await mongoose.disconnect()
    await closeRedis()
  } catch (err) {
    console.error('Error during shutdown:', err.message)
  }

  process.exit(0)
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
