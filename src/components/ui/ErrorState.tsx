export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="text-center py-20">
      <div className="text-red-500 text-6xl mb-4">⚠️</div>
      <h3 className="font-display font-bold text-lg text-charcoal-900 mb-2">Something went wrong</h3>
      <p className="text-brown-500 text-sm mb-6">{message}</p>
      <button onClick={onRetry} className="btn-primary">
        Try again
      </button>
    </div>
  )
}
