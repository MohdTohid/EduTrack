import { regexes } from 'zod/v4/core'

export type AccountField = 'name' | 'email' | 'password'
export const minPassword = 10
export const maxPassword = 128

// Use the same checks in the form and the API. Only names and addresses are trimmed.
export function accountIssue(field: AccountField, value: string): string | undefined {
  if (field === 'password') {
    if (!value) return 'Enter your password.'
    if (!value.trim()) return 'Your password can’t contain only spaces.'
    if (value.length < minPassword) return `Use at least ${minPassword} characters.`
    if (value.length > maxPassword) return `Use at most ${maxPassword} characters.`
    return
  }
  const text = value.trim()
  if (field === 'name') {
    if (!text) return 'Enter your full name.'
    if (text.length > 90) return 'Use at most 90 characters for your name.'
    if (!/\p{L}/u.test(text)) return 'Your name must include at least one letter.'
    return
  }
  if (!text) return 'Enter your email address.'
  if (text.length > 254) return 'Use an email address with at most 254 characters.'
  const [local, domain] = text.split('@')
  if (
    !regexes.email.test(text) ||
    local.length > 64 ||
    domain.split('.').some((part) => part.length > 63 || part.endsWith('-'))
  )
    return 'Enter a full email address, like name@gmail.com or name@bennett.edu.in.'
}

// Spelling hints are optional. A similar domain can be a real address.
const corrections = new Map([
  ['gmial.com', 'gmail.com'],
  ['gamil.com', 'gmail.com'],
  ['gmai.com', 'gmail.com'],
  ['gmaill.com', 'gmail.com'],
  ['gmail.con', 'gmail.com'],
  ['gmail.comm', 'gmail.com'],
  ['gmail.cm', 'gmail.com'],
  ['gmail.om', 'gmail.com'],
  ['gmail.cmo', 'gmail.com'],
  ['gmail.co', 'gmail.com'],
  ['bennet.edu.in', 'bennett.edu.in'],
  ['benett.edu.in', 'bennett.edu.in'],
  ['bennett.ed.in', 'bennett.edu.in'],
  ['bennett.edu', 'bennett.edu.in'],
  ['bennett.edu.im', 'bennett.edu.in'],
  ['bennett.edu.inn', 'bennett.edu.in'],
])

export function suggestedDomain(address: string) {
  return corrections.get(address.trim().toLowerCase().split('@')[1])
}
