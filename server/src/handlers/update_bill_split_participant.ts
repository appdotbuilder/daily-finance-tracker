import { db } from '../db';
import { billSplitParticipantsTable } from '../db/schema';
import { type UpdateBillSplitParticipantInput, type BillSplitParticipant } from '../schema';
import { eq } from 'drizzle-orm';

export const updateBillSplitParticipant = async (input: UpdateBillSplitParticipantInput): Promise<BillSplitParticipant> => {
  try {
    // Build update object with only provided fields
    const updateData: Record<string, any> = {};
    
    if (input.amount_owed !== undefined) {
      updateData['amount_owed'] = input.amount_owed.toString(); // Convert number to string for numeric column
    }
    
    if (input.status !== undefined) {
      updateData['status'] = input.status;
    }

    // Update the participant record
    const result = await db.update(billSplitParticipantsTable)
      .set({
        ...updateData,
        updated_at: new Date()
      })
      .where(eq(billSplitParticipantsTable.id, input.id))
      .returning()
      .execute();

    if (result.length === 0) {
      throw new Error(`Bill split participant with id ${input.id} not found`);
    }

    // Convert numeric fields back to numbers before returning
    const participant = result[0];
    return {
      ...participant,
      amount_owed: parseFloat(participant.amount_owed) // Convert string back to number
    };
  } catch (error) {
    console.error('Bill split participant update failed:', error);
    throw error;
  }
};