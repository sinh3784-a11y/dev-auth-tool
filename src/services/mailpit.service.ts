import { env } from '../config/env'

interface MailpitAddress {
  Address: string
}

interface MailpitMessageSummary {
  ID: string
  To: MailpitAddress[] | null
  Subject: string
  Created: string
}

interface MailpitMessageList {
  messages: MailpitMessageSummary[]
}

interface MailpitMessageDetail {
  Text?: string
  HTML?: string
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms))

const extractToken = (content: string): string | null => {
  const match = content.match(/[?&]token=([A-Za-z0-9_-]{43})/)
  return match?.[1] ?? null
}

export const mailpitService = {
  isConfigured(): boolean {
    return Boolean(env.mailpitUrl)
  },

  async isAvailable(): Promise<boolean> {
    try {
      if (!env.mailpitUrl) return false
      const response = await fetch(`${env.mailpitUrl}/api/v1/info`, {
        signal: AbortSignal.timeout(4000),
      })
      return response.ok
    } catch {
      return false
    }
  },

  async findLatestToken(
    email: string,
    subjectIncludes?: string,
    attempts = 4,
  ): Promise<string | null> {
    if (!env.mailpitUrl) {
      return null
    }

    const normalizedEmail = email.trim().toLowerCase()

    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        const listResponse = await fetch(
          `${env.mailpitUrl}/api/v1/messages?limit=50`,
          { signal: AbortSignal.timeout(5000) },
        )
        if (!listResponse.ok) {
          return null
        }

        const list = (await listResponse.json()) as MailpitMessageList
        const message = list.messages.find((item) => {
          const addresses = item.To ?? []
          const matchesRecipient = addresses.some(
            (address) =>
              address.Address.trim().toLowerCase() === normalizedEmail,
          )
          const matchesSubject = subjectIncludes
            ? item.Subject.toLowerCase().includes(subjectIncludes.toLowerCase())
            : true
          return matchesRecipient && matchesSubject
        })

        if (message) {
          const detailResponse = await fetch(
            `${env.mailpitUrl}/api/v1/message/${message.ID}`,
            { signal: AbortSignal.timeout(5000) },
          )
          if (detailResponse.ok) {
            const detail = (await detailResponse.json()) as MailpitMessageDetail
            const token = extractToken(`${detail.Text ?? ''}\n${detail.HTML ?? ''}`)
            if (token) {
              return token
            }
          }
        }
      } catch {
        return null
      }

      await sleep(700)
    }

    return null
  },
}
