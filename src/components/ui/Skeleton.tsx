import { cn } from '../../utils/cn'

export const Skeleton = ({
  className,
}: {
  className?: string
}) => (
  <div
    className={cn(
      'skeleton-shimmer relative overflow-hidden rounded-lg bg-slate-200/80 dark:bg-white/8',
      className,
    )}
    aria-hidden="true"
  />
)

export const SkeletonCard = ({ rows = 3 }: { rows?: number }) => (
  <div className="surface space-y-3 p-5">
    <Skeleton className="h-4 w-1/3" />
    {Array.from({ length: rows }).map((_, index) => (
      <Skeleton key={index} className="h-8 w-full" />
    ))}
  </div>
)
