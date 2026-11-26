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

export type Tx = postgres.TransactionSql

/**
 * Runs fn in one transaction (sql.begin). If Postgres aborts it with a deadlock or serialization failure,
 * the whole transaction is retried (up to 3 tries), so it ends with a normal business error, never a 500.
 */
export async function transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return (await sql.begin(fn)) as T
    } catch (error) {
      const retryable = error instanceof postgres.PostgresError && (error.code === '40P01' || error.code === '40001')
      if (!retryable || attempt >= 3) throw error
    }
  }
}

/** True when error is a unique-constraint violation of the named constraint or index. */
export function isUniqueViolation(error: unknown, constraint: string): boolean {
  return error instanceof postgres.PostgresError && error.code === '23505' && error.constraint_name === constraint
}
