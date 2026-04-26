import { Skeleton } from "@/components/ui/skeleton";

export default function ProfileSettingsLoading() {
  return (
    <div className="pb-8">
      <Skeleton className="mb-6 h-5 w-28" />

      <div className="bg-card rounded-xl border">
        <div className="border-b p-6">
          <Skeleton className="h-7 w-48" />
        </div>
        <div className="space-y-6 p-6">
          <div className="flex items-center gap-4">
            <Skeleton className="h-20 w-20 rounded-full" />
            <Skeleton className="h-10 w-32" />
          </div>
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
          <Skeleton className="h-10 w-28" />
        </div>
      </div>
    </div>
  );
}
