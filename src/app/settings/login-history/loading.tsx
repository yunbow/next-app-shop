import { Skeleton } from "@/components/ui/skeleton";

export default function LoginHistoryLoading() {
  return (
    <div className="pb-6">
      <Skeleton className="mb-6 h-5 w-28" />
      <Skeleton className="mb-6 h-8 w-36" />

      <div className="bg-card rounded-xl border">
        <div className="border-b p-4">
          <Skeleton className="h-5 w-32" />
        </div>
        <div className="p-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-start gap-3 border-b p-3 last:border-0">
              <Skeleton className="mt-0.5 h-5 w-5 shrink-0 rounded" />
              <div className="flex-1 space-y-1">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-48" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
