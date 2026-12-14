import { LoadingSkeleton } from "@/components/ui/loading-skeleton";

export default function OwnerDashboardLoading() {
  return (
    <div className="space-y-8">
      <div>
        <div className="h-4 w-32 animate-pulse rounded bg-patawi-sage" />
        <div className="mt-3 h-9 w-64 animate-pulse rounded bg-patawi-sage" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-32 animate-pulse rounded-lg bg-patawi-sage/70"
          />
        ))}
      </div>
      <LoadingSkeleton rows={5} />
    </div>
  );
}
