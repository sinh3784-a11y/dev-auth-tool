import { parseApiError } from './errors'

export const resetRequestAccepted =
  'If this account can receive a password reset email, check its inbox and spam folder for a link.'
export const verificationRequestAccepted =
  'If this account is eligible for verification, check its inbox and spam folder for a link.'

export const invalidEmailLink = 'This link may be invalid, expired, replaced, or already used. Request a new link.'

export const emailAuthError = (error: unknown, action: 'verify' | 'reset' | 'request'): string => {
  const { status, message } = parseApiError(error)
  switch (status) {
    case 400:
      if (action === 'verify') return invalidEmailLink
      if (action === 'reset') {
        return 'The link or password was rejected. Check the password requirements or request a new reset link if it expired, was replaced, or was already used.'
      }
      return 'Check the email address and try again.'
    case 403:
      return 'The security check was rejected. Allow cookies for this site, then try again.'
    case 429:
    case 502:
    case 503:
    case 504:
      return message
    default:
      return 'The request could not be completed. Try again shortly.'
  }
}
