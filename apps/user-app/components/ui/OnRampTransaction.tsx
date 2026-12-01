import { Card } from "@repo/ui/card";
import { formatPaise } from "../../lib/format";

type OnRampStatus = "Success" | "Failure" | "Processing";

type OnRampTransaction = {
  id: string | number;
  time: Date;
  amount: number;
  status: OnRampStatus;
  provider: string;
};

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeZone: "Asia/Kolkata",
});

const STATUS: Record<OnRampStatus, { label: string; className: string }> = {
  Success: { label: "Received", className: "text-green-600" },
  Processing: { label: "Processing", className: "text-amber-600" },
  Failure: { label: "Failed", className: "text-red-600" },
};

export function OnRampTransactions({
  transactions,
}: {
  transactions: OnRampTransaction[];
}) {
  return (
    <Card title="Recent Transactions">
      {transactions.length === 0 ? (
        <p className="py-8 text-center">No recent transactions</p>
      ) : (
        <ul className="divide-y divide-slate-200">
          {transactions.map((t) => {
            const status = STATUS[t.status];
            return (
              <li key={t.id} className="flex justify-between py-2">
                <div>
                  <div className="text-sm">
                    {status.label} from {t.provider}
                  </div>
                  <time
                    dateTime={t.time.toISOString()}
                    className="text-xs text-slate-600"
                  >
                    {dateFormatter.format(t.time)}
                  </time>
                </div>
                <div className={`flex flex-col justify-center ${status.className}`}>
                  {t.status === "Success" && "+ "}
                  {formatPaise(t.amount)}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}