import { LOGIN_EMAIL_DOMAIN } from './config'

const USERNAME = /^[a-z0-9][a-z0-9._-]{0,31}$/

/** `Alex` → `alex@our-space.invalid`. A full email (contains @) is passed through unchanged. */
export function loginToEmail(login: string): string {
  const v = login.trim().toLowerCase()
  if (v.includes('@')) return v
  if (!USERNAME.test(v)) throw new Error('Usernames use letters, numbers, dots, dashes or underscores.')
  return `${v}@${LOGIN_EMAIL_DOMAIN}`
}

/** `alex@our-space.invalid` → `alex`; any other address is shown as-is. */
export function displayLogin(email: string | null | undefined): string {
  if (!email) return ''
  const suffix = `@${LOGIN_EMAIL_DOMAIN}`
  return email.toLowerCase().endsWith(suffix) ? email.slice(0, -suffix.length) : email
}
