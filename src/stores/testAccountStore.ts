export interface TestAccounts {
  accountName: string
  email: string
  password: string
  adminEmail: string
  adminPassword: string
}

type Listener = () => void

const suffix = Date.now().toString(36)

let accounts: TestAccounts = {
  accountName: 'Auth Lab Test User',
  email: `authlab.tests+${suffix}@example.test`,
  password: 'AuthLab!2345',
  adminEmail: '',
  adminPassword: '',
}

const listeners = new Set<Listener>()

export const getTestAccounts = (): TestAccounts => accounts

export const setTestAccounts = (next: Partial<TestAccounts>): void => {
  accounts = { ...accounts, ...next }
  listeners.forEach((listener) => listener())
}

export const subscribeTestAccounts = (listener: Listener): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
