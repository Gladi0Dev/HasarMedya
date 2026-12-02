// Kept in sync with the CHECK constraints in supabase/schema.sql.
export const LIMITS = {
  titleMin: 8,
  titleMax: 120,
  bodyMin: 10,
  bodyMax: 5000,
  nameMin: 3,
  nameMax: 24
} as const
