import { Compass } from 'lucide-react'
import { ButtonLink } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'

export const NotFoundPage = () => (
  <EmptyState
    icon={Compass}
    title="Page not found"
    description="The route does not exist in Cinema Auth Lab."
    action={
      <ButtonLink to="/" variant="primary" size="sm">
        Back to dashboard
      </ButtonLink>
    }
  />
)
