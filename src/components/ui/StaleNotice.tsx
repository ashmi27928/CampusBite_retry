/** For pages that keep their last data on screen when an update fails. */
export function StaleNotice({ query }: { query: { isRefetchError: boolean; isPaused: boolean; failureCount: number } }) {
  // failureCount: warn on the first failure, not after all the retries
  if (!query.isRefetchError && !query.isPaused && !query.failureCount) return null
  return (
    <p role="alert" className="card sticky top-3 md:top-20 z-20 mb-4 font-medium text-red-700">
      Not updating. Check your internet connection.
    </p>
  )
}
