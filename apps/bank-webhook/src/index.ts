import express from "express";
import "dotenv/config";
import { prisma, OnRampTransaction } from "@repo/db";
import { z } from "zod"


const webhookSchema = z.object({
  token: z.string(),
  userId: z.string(),
  amount: z.coerce.number().int().positive()
});

const app = express();
const port = process.env.PORT ?? 4000;

app.use(express.json())

app.post("/", async (req, res) => {
  const secret = req.headers["x-webhook-secret"]
  if (!secret || secret !== process.env.MOCK_BANK_SECRET) {
    return res.status(401).json({ message: "Unauthorized webhook" })
  }

  const parsed = webhookSchema.safeParse({
    token: req.body.token,
    userId: req.body.user_identifier,
    amount: req.body.amount
  })

  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid payload" });
  }

  const { token, userId, amount } = parsed.data;

  try {
    await prisma.$transaction(async (tx) => {
      const [txRecord] = await tx.$queryRaw<OnRampTransaction[]>`SELECT * FROM "OnRampTransaction" WHERE token = ${token} FOR UPDATE`
      if (!txRecord) {
        throw new Error("Transaction not found")
      }
      if (txRecord.status === "Success") {
        return
      }
      if (txRecord.status === "Failure" || txRecord.userId !== userId) {
        throw new Error("Transaction state mismatch")
      }
      if (txRecord.amount !== amount) {
        // bank says a different amount arrived than we expected — don't silently trust either number
        throw new Error("Amount mismatch")
      }
      await tx.balance.update({ where: { userId }, data: { amount: { increment: amount } } })
      await tx.onRampTransaction.update({ where: { token }, data: { status: "Success" } })
    })

    return res.status(200).json({ message: "Captured" })
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error(message);
    if (message === "Transaction not found") {
      return res.status(404).json({ message: message })
    }
    if (message === "Transaction state mismatch" || message === "Amoung mismatch") {
      return res.status(400).json({ message: message })
    }
    return res.status(500).json({ message: "Internal Server Error" });
  }
});

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});