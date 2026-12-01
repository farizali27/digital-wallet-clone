import { prisma } from "@repo/db";
import { AddMoney } from "../../../components/ui/AddMoneyCard";
import { BalanceCard } from "../../../components/ui/BalanceCard";
import { OnRampTransactions } from "../../../components/ui/OnRampTransaction";
import { requireSession } from "../../../lib/require-session";

async function getBalance(userId: string) {
  const balance = await prisma.balance.findUnique({ where: { userId } });
  return {
    unlocked: balance?.amount ?? 0,
    locked: balance?.locked ?? 0,
  };
}

async function getOnRampTransactions(userId: string) {
  const txns = await prisma.onRampTransaction.findMany({
    where: { userId },
    orderBy: { startTime: "desc" },
    take: 10,
  });

  return txns.map((t) => ({
    id: t.id,
    time: t.startTime,
    amount: t.amount,
    status: t.status,
    provider: t.provider,
  }));
}

export default async function TransferPage() {
  const session = await requireSession();
  const userId = session.user.id;

  const [balance, transactions] = await Promise.all([
    getBalance(userId),
    getOnRampTransactions(userId),
  ]);

  return (
    <div className="w-full">
      <h1 className="mb-8 pt-8 text-4xl font-bold text-[#6a51a6]">Transfer</h1>
      <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2">
        <AddMoney />
        <div className="space-y-4">
          <BalanceCard unlocked={balance.unlocked} locked={balance.locked} />
          <OnRampTransactions transactions={transactions} />
        </div>
      </div>
    </div>
  );
}