"use server";

import { prisma } from "@repo/db";
import { headers } from "next/headers";
import { auth } from "../auth";

export async function createOnRampTransaction(provider: string, amount: number) {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user?.id) {
        return {
            message: "Unauthenticated request"
        };
    }

    // Ideally the token should come from the banking provider (hdfc/axis)
    const token = crypto.randomUUID();

    await prisma.onRampTransaction.create({
        data: {
            provider,
            status: "Processing",
            startTime: new Date(),
            token,
            userId: session.user.id, // String now, no Number() cast
            amount: amount * 100
        }
    });

    return {
        message: "Done"
    };
}