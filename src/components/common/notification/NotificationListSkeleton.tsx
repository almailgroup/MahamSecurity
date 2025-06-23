import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const NotificationListSkeleton = () => {
  return (
    <Card>
      <CardContent className="grid grid-cols-1 gap-x-6 gap-y-4">
            <div className="grid md:grid-cols-2 gap-x-6 gap-y-3">
              {[1, 2].map((item) => (
                <Card key={item} className="p-3">
                  <CardContent className="p-0 xl:p-0">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-4">
                        <Skeleton className="w-8 h-8 rounded-full" />
                        <div className="flex flex-col gap-1.5 w-full">
                          <Skeleton className="h-4 w-24 mb-1" /> {/* name */}
                          <Skeleton className="h-3 w-40 mb-1" /> {/* description */}
                          <Skeleton className="h-3 w-32" /> {/* time */}
                        </div>
                      </div>
                      <Skeleton className="w-8 h-8 rounded" /> {/* delete button */}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
      </CardContent>
    </Card>
  );
};

export default NotificationListSkeleton; 