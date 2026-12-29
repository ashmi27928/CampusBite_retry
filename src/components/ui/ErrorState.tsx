import { EmptyState } from '@/components/ui/EmptyState'
import { errorText } from '@/lib/utils'

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert">
      <EmptyState title="Could not load this" hint={errorText({ message })}>
        <button onClick={onRetry} className="btn-primary">Try again</button>
      </EmptyState>
    </div>
  )
}
