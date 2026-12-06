export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4
  label: 'Very weak' | 'Weak' | 'Fair' | 'Strong' | 'Very strong'
  suggestions: string[]
}

export const getPasswordStrength = (password: string): PasswordStrength => {
  const suggestions: string[] = []
  let score = 0

  if (password.length >= 8) {
    score += 1
  } else {
    suggestions.push('Use at least 8 characters')
  }

  if (password.length >= 12) {
    score += 1
  } else {
    suggestions.push('12 or more characters is stronger')
  }

  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) {
    score += 1
  } else {
    suggestions.push('Mix upper and lower case letters')
  }

  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) {
    score += 1
  } else {
    suggestions.push('Add a number and a symbol')
  }

  const bounded = Math.min(4, score) as 0 | 1 | 2 | 3 | 4
  const labels: PasswordStrength['label'][] = [
    'Very weak',
    'Weak',
    'Fair',
    'Strong',
    'Very strong',
  ]

  return {
    score: bounded,
    label: labels[bounded],
    suggestions,
  }
}
