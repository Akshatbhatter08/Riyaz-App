/**
 * Centralized Date Utilities for Riyaz App
 * 
 * All date arithmetic is done in strict UTC space to avoid server-local
 * timezone issues (e.g. Vercel running in UTC while user is in IST).
 */

const TIMEZONE = "Asia/Kolkata"

/** Returns today's date as YYYY-MM-DD strictly in IST */
export function getTodayIST(): string {
  // 'en-CA' safely formats as YYYY-MM-DD
  return new Date().toLocaleDateString("en-CA", { timeZone: TIMEZONE })
}

/** 
 * Adds N days to a YYYY-MM-DD date string safely.
 * Returns a new YYYY-MM-DD string.
 */
export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().split("T")[0]
}

/** 
 * Returns true if date1 <= date2 (both YYYY-MM-DD format)
 */
export function isBeforeOrEqual(date1: string, date2: string): boolean {
  return date1 <= date2 // String comparison works perfectly for YYYY-MM-DD
}

/**
 * Returns true if date1 < date2 (both YYYY-MM-DD format)
 */
export function isBefore(date1: string, date2: string): boolean {
  return date1 < date2
}
