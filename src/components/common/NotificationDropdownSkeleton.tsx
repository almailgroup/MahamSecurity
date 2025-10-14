import { Skeleton } from "@/components/ui/skeleton";

export function NotificationSkeleton() {
  return (
    <div className="p-2 space-y-4">
      {[1, 2, 3].map((i) => (
        <div key={i} className="mb-4">
          <div className="flex rtl:flex-row-reverse">
            <Skeleton className="h-3 w-16 mb-3" />
          </div>
          <div className="space-y-3">
            {[1, 2].map((j) => (
              <div key={j} className="flex items-start gap-2 p-2 rtl:flex-row-reverse">
                <Skeleton className="w-8 h-8 rounded-full" />
                <div className="flex-1 space-y-1 flex flex-col rtl:items-end">
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-2 w-12" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
