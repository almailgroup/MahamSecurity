import { cn } from "@/lib/cn";

/**
 * Revenue by month as labelled horizontal bars: the month, a bar and the amount written out. A real
 * table underneath, so screen readers read "March, KWD 120.000". Works the same in Arabic.
 */
export function RevenueBars({
  months,
  amounts,
  labels,
  caption,
  monthHeader,
  amountHeader,
}: {
  months: string[];
  amounts: number[];
  /** The amounts as text ("KWD 120.000"). */
  labels: string[];
  caption: string;
  monthHeader: string;
  amountHeader: string;
}) {
  const highest = Math.max(0, ...amounts);
  return (
    <table className="w-full border-collapse text-body">
      <caption className="sr-only">{caption}</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">{monthHeader}</th>
          <th scope="col">{amountHeader}</th>
        </tr>
      </thead>
      <tbody>
        {months.map((month, index) => {
          const amount = amounts[index] ?? 0;
          const share = highest > 0 ? Math.max(amount > 0 ? 2 : 0, Math.round((amount / highest) * 100)) : 0;
          return (
            <tr key={month} className="border-b border-outline last:border-b-0">
              <th scope="row" className="w-16 py-2 pe-3 text-start font-medium whitespace-nowrap text-fg sm:w-24">
                {month}
              </th>
              <td className="py-2">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                  <div className="h-4 min-w-0 flex-1 rounded-full bg-surface-muted" aria-hidden="true">
                    <div
                      className={cn("h-4 rounded-full", amount > 0 ? "bg-brand" : "bg-transparent")}
                      style={{ width: `${share}%` }}
                    />
                  </div>
                  <span
                    dir="ltr"
                    className={cn(
                      "text-start whitespace-nowrap tabular-nums sm:w-36 sm:text-end",
                      amount > 0 ? "font-semibold text-fg" : "text-fg-muted",
                    )}
                  >
                    {labels[index]}
                  </span>
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
