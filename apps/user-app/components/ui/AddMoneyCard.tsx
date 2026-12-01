"use client";

import { useState } from "react";
import { Button } from "@repo/ui/button";
import { Card } from "@repo/ui/card";
import { Select } from "@repo/ui/Select";
import { TextInput } from "@repo/ui/Textinput";
import { createOnRampTransaction } from "../../lib/actions/createOnrampTransaction"; 

const MOCK_BANK = {
  name: "Mock Bank",
  redirectUrl: process.env.NEXT_PUBLIC_MOCK_BANK_URL ?? "",
};

const SUPPORTED_BANKS = [MOCK_BANK];

export const AddMoney = () => {
  const [bankName, setBankName] = useState(MOCK_BANK.name);
  const [amount, setAmount] = useState(0);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bank = SUPPORTED_BANKS.find((b) => b.name === bankName);

  async function handleAddMoney() {
    if (!bank || !bank.redirectUrl) {
      setError("Bank is not configured.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid amount.");
      return;
    }

    setError(null);
    setIsPending(true);
    try {
      await createOnRampTransaction(bank.name, amount);
      window.location.href = bank.redirectUrl;
    } catch {
      setError("Something went wrong. Please try again.");
      setIsPending(false);
    }
  }

  return (
    <Card title="Add Money">
      <div className="w-full">
        <TextInput
          label="Amount"
          placeholder="Amount"
          type="number"
          min={1}
          onChange={(val) => setAmount(Number(val))}
        />

        <div className="py-4 text-left">Bank</div>
        <Select
          aria-label="Bank"
          value={bankName}
          onSelect={setBankName}
          options={SUPPORTED_BANKS.map((b) => ({
            value: b.name,
            label: b.name,
          }))}
        />

        {error && (
          <p role="alert" className="pt-2 text-sm text-red-600">
            {error}
          </p>
        )}

        <div className="flex justify-center pt-4">
          <Button onClick={handleAddMoney} disabled={isPending}>
            {isPending ? "Processing..." : "Add Money"}
          </Button>
        </div>
      </div>
    </Card>
  );
};