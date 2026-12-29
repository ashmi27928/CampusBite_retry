import { EmptyState } from '@/components/ui/EmptyState'

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert">
      <EmptyState title="Something went wrong" hint={message}>
        <button onClick={onRetry} className="btn-primary">Try again</button>
      </EmptyState>
    </div>
  )
}
