import { db } from '../db';
import { billSplitParticipantsTable, billSplitsTable, usersTable } from '../db/schema';
import { type CreateBillSplitParticipantInput, type BillSplitParticipant } from '../schema';
import { eq, and } from 'drizzle-orm';

export async function addBillSplitParticipant(input: CreateBillSplitParticipantInput): Promise<BillSplitParticipant> {
  try {
    // Validate that the bill split exists
    const billSplit = await db.select()
      .from(billSplitsTable)
      .where(eq(billSplitsTable.id, input.bill_split_id))
      .execute();

    if (billSplit.length === 0) {
      throw new Error(`Bill split with id ${input.bill_split_id} does not exist`);
    }

    // Validate that the user exists
    const user = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (user.length === 0) {
      throw new Error(`User with id ${input.user_id} does not exist`);
    }

    // Check if the user is already a participant in this bill split
    const existingParticipant = await db.select()
      .from(billSplitParticipantsTable)
      .where(
        and(
          eq(billSplitParticipantsTable.bill_split_id, input.bill_split_id),
          eq(billSplitParticipantsTable.user_id, input.user_id)
        )
      )
      .execute();

    if (existingParticipant.length > 0) {
      throw new Error(`User ${input.user_id} is already a participant in bill split ${input.bill_split_id}`);
    }

    // Insert the new participant
    const result = await db.insert(billSplitParticipantsTable)
      .values({
        bill_split_id: input.bill_split_id,
        user_id: input.user_id,
        amount_owed: input.amount_owed.toString(),
        status: input.status // Status is guaranteed to exist due to Zod default
      })
      .returning()
      .execute();

    // Convert numeric fields back to numbers before returning
    const participant = result[0];
    return {
      ...participant,
      amount_owed: parseFloat(participant.amount_owed)
    };
  } catch (error) {
    console.error('Failed to add bill split participant:', error);
    throw error;
  }
}