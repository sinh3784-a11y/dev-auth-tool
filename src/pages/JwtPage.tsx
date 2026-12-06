import { Alert, Card, CardBody, JsonViewer, PageHeader } from '../components/ui'
import { useAuth } from '../hooks/useAuth'
import { useCountdown } from '../hooks/useCountdown'
import { formatDateTime } from '../utils/format'
import { decodeJwt } from '../utils/jwt'
import { tokenStore } from '../utils/tokenStore'

export const JwtPage = () => {
  const { expiresAt } = useAuth()
  const countdown = useCountdown(expiresAt)
  const claims = decodeJwt(tokenStore.getAccessToken())
  return <div className="space-y-5">
    <PageHeader title="JWT Lab" />
    <Alert tone="info">These claims are decoded in the browser. The backend verifies the signature and enforces account and role policy on protected requests.</Alert>
    <Card><CardBody>
      {claims ? <JsonViewer value={{
        role: claims.role,
        token_version: claims.token_version,
        token_type: claims.token_type,
        issuer: claims.iss,
        issuedAt: formatDateTime(claims.iat ? claims.iat * 1000 : null),
        expiresAt: formatDateTime(expiresAt),
        remaining: countdown.expired ? 'Expired' : countdown.formatted,
      }} /> : <p>Sign in to inspect access-token claims.</p>}
    </CardBody></Card>
  </div>
}
