// app.js
//
// The Express app (middleware + routes), without starting a server or connecting
// to the database. server.js starts it; the tests import it directly.
// Do NOT import env.js here: server.js loads the .env file first.

import express from 'express'
import helmet from 'helmet'
import mongoSanitize from 'express-mongo-sanitize'
import cors from 'cors'
import morgan from 'morgan'
import cookieParser from 'cookie-parser'
import compression from 'compression'
import mongoose from 'mongoose'
import { redisStatus } from './utils/redis.js'
import authRouter from './routes/auth.js'
import productsRouter from './routes/products.js'
import cartRouter from './routes/cart.js'
import ordersRouter from './routes/orders.js'
import adminUsersRouter from './routes/adminUsers.js'
import uploadRouter from './routes/upload.js'
import statsRouter from './routes/stats.js'
import searchRouter from './routes/search.js'
import publicRouter from './routes/public.js'
import bundleRoutes from "./routes/bundles.js";
import adminOrdersRouter from './routes/adminOrder.js'
import adminEmailsRouter from './routes/adminEmails.js'
import adminCustomersRouter from './routes/adminCustomers.js'
import adminBundleRouter from './routes/adminBundles.js'
import adminProductRouter from './routes/adminProduct.js'
import wishlistRouter from './routes/wishlist.js'
import returnsRouter from './routes/return.js'
import notificationRoutes from './routes/notification.js'
import user from './routes/user.js'
import address from './routes/address.js'
import newsletter from './routes/newsletter.js'
import contect from './routes/contect.js'
import productRequestRouter from './routes/product-request.js'
import inventoryRouter from "./routes/inventory.js";
import couponsRouter from "./routes/coupons.js";
import adminCouponsRouter from "./routes/adminCoupons.js";
import { apiLimiter } from './middleware/rateLimit.js'

const app = express()

// Behind nginx / a load balancer: use the client IP from X-Forwarded-For so
// rate limits are per visitor, not one shared limit for everyone.
app.set('trust proxy', Number(process.env.TRUST_PROXY ?? 1))
app.disable('x-powered-by')

// Security headers. This is a JSON API (no HTML), so a strict CSP is safe.
app.use(helmet({
  contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}))

/* -------------------------------------------------------------------------- */
/*                         ALLOWED ORIGINS (as before)                        */
/* -------------------------------------------------------------------------- */

const allowedOrigins = [
  process.env.CLIENT_ORIGIN_WEB,
  process.env.CLIENT_ORIGIN_APP,
  process.env.LOCAL_NETWORK
].filter(Boolean)

/* -------------------------------------------------------------------------- */
/*                                CORS CONFIG                                 */
/* -------------------------------------------------------------------------- */

app.use(cors({
  origin: function (origin, callback) {
    // No Origin = mobile app / server-to-server (CORS is a browser rule).
    if (!origin) return callback(null, true)
    // Unknown sites get no CORS headers, so browsers block them.
    callback(null, allowedOrigins.includes(origin))
  },
  credentials: true,  // <-- MUST be true for cookies
}))

/* -------------------------------------------------------------------------- */
/*                             PARSERS & LOGGING                               */
/* -------------------------------------------------------------------------- */
app.use("/api/orders/webhook", express.raw({ type: "application/json", limit: "1mb" }));
// gzip JSON responses (product lists are large); skips tiny bodies and already-compressed content
app.use(compression())
app.use(express.json({ limit: "200kb" }))
app.use(express.urlencoded({ extended: false, limit: "200kb" }))
app.use(cookieParser())

// Strip MongoDB operators ($ne, $gt, $where...) and dotted keys from
// body/query/params, so user input can never change a database query.
app.use(mongoSanitize({ replaceWith: '_' }))

// Don't log query strings (they can hold emails / order numbers).
morgan.token('path', (req) => req.originalUrl.split('?')[0])
app.use(morgan(process.env.NODE_ENV === 'production'
  ? ':remote-addr :method :path :status :res[content-length] - :response-time ms'
  : 'dev', { skip: () => process.env.NODE_ENV === 'test' }))

app.use('/api', apiLimiter)

/* -------------------------------------------------------------------------- */
/*                                 ROUTES                                      */
/* -------------------------------------------------------------------------- */

// Health check for the load balancer / uptime monitor: 503 when MongoDB is not connected.
// Redis is reported but never fails the check (it is only a cache).
app.get('/api/health', (_req, res) => {
  const mongo = mongoose.connection.readyState === 1

  res.status(mongo ? 200 : 503).json({
    ok: mongo,
    service: 'dream-shop-backend',
    mongo: mongo ? 'up' : 'down',
    redis: redisStatus()
  })
})

app.use('/api/auth', authRouter)
app.use('/api/products', productsRouter)
app.use("/api/search", searchRouter)
app.use('/api/cart', cartRouter)
app.use('/api/orders', ordersRouter)
app.use('/api/admin/emails', adminEmailsRouter)
app.use('/api/admin/customers', adminCustomersRouter)
app.use('/api/admin', adminUsersRouter)
app.use('/api/admin/upload', uploadRouter)
app.use('/api/admin/stats', statsRouter)
app.use("/api/bundles", bundleRoutes)
app.use('/api/admin/orders', adminOrdersRouter)
app.use('/api/admin/bundles', adminBundleRouter)
app.use('/api/admin/products', adminProductRouter)
app.use('/api/admin/coupons', adminCouponsRouter)
app.use('/api/coupons', couponsRouter)
app.use('/api', publicRouter)
app.use('/api/wishlist', wishlistRouter)
app.use('/api/returns', returnsRouter)
app.use("/api/notifications", notificationRoutes);
app.use('/api/user', user)
app.use('/api/address', address)
app.use('/api/newsletter', newsletter)
app.use('/api/contact', contect)
app.use('/api/product-request', productRequestRouter)
app.use("/api/inventory", inventoryRouter);

/* -------------------------------------------------------------------------- */
/*                       404 + ERROR HANDLER (no internals)                    */
/* -------------------------------------------------------------------------- */

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' })
})

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  const status = err.status || err.statusCode || 500

  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request too large' })
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON' })
  }

  if (status >= 500) {
    console.error(`[${req.method} ${req.originalUrl.split('?')[0]}]`, err.message)
  }

  res.status(status).json({ error: status >= 500 ? 'Something went wrong' : err.message })
})

export default app
