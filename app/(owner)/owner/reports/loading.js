import { LoadingSkeleton } from "@/components/ui/loading-skeleton";

export default function OwnerReportsLoading() {
  return (
    <div className="space-y-8">
      <div className="h-10 w-64 animate-pulse rounded bg-patawi-sage" />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-28 animate-pulse rounded-lg bg-patawi-sage/70"
          />
        ))}
      </div>
      <LoadingSkeleton rows={6} />
    </div>
  );
}
