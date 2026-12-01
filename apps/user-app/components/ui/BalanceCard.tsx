import { Card } from "@repo/ui/card";

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});

// Amounts are stored in paise (1/100 of a rupee)
const formatPaise = (paise: number) => inr.format(paise / 100);

function Row({
  label,
  value,
  last = false,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <div
      className={`flex justify-between py-2 ${
        last ? "" : "border-b border-slate-300"
      }`}
    >
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export function BalanceCard({
  unlocked,
  locked,
}: {
  unlocked: number;
  locked: number;
}) {
  return (
    <Card title="Balance">
      <dl>
        <Row label="Unlocked balance" value={formatPaise(unlocked)} />
        <Row label="Locked balance" value={formatPaise(locked)} />
        <Row label="Total balance" value={formatPaise(unlocked + locked)} last />
      </dl>
    </Card>
  );
}