export default function LoadingSkeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-lg bg-slate-200/70 ${className}`} aria-hidden="true" />
}

export function SkeletonCard({ className = '' }) {
  return (
    <div className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm ${className}`} aria-hidden="true">
      <div className="flex items-center gap-3">
        <LoadingSkeleton className="h-10 w-10 rounded-lg" />
        <div className="flex-1 space-y-2">
          <LoadingSkeleton className="h-3.5 w-2/3" />
          <LoadingSkeleton className="h-3 w-1/3" />
        </div>
      </div>
      <div className="mt-5 space-y-2">
        <LoadingSkeleton className="h-3 w-full" />
        <LoadingSkeleton className="h-3 w-4/5" />
      </div>
    </div>
  )
}
