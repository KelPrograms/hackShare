import 'server-only'
import postgres from 'postgres'

// One postgres.js client for the whole server. This connection is the `postgres` superuser and bypasses
// RLS, so every caller must establish the user with requireUser()/getCurrentUser() first.

const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is not set (copy .env.example to .env.local)')

function createClient() {
  return postgres(url as string, {
    max: 10,
    // Columns come back camelCased (display_name → displayName), matching the API contracts.
    transform: postgres.camel,
    // Quiet the "relation already exists"-style NOTICE messages in the dev server log.
    onnotice: () => {},
  })
}

// In dev, Next.js re-evaluates modules on every hot reload; keeping the client on globalThis
// stops each reload from opening a fresh pool of connections.
const globalForDb = globalThis as unknown as { __teamfinderSql?: postgres.Sql }

export const sql: postgres.Sql = globalForDb.__teamfinderSql ?? createClient()

if (process.env.NODE_ENV !== 'production') globalForDb.__teamfinderSql = sql
