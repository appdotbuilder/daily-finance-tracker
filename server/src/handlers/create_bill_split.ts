import { db } from '../db';
import { billSplitsTable, usersTable } from '../db/schema';
import { type CreateBillSplitInput, type BillSplit } from '../schema';
import { eq } from 'drizzle-orm';

export const createBillSplit = async (input: CreateBillSplitInput): Promise<BillSplit> => {
  try {
    // Verify creator user exists to prevent foreign key constraint violations
    const creatorUser = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.creator_user_id))
      .execute();

    if (creatorUser.length === 0) {
      throw new Error(`User with id ${input.creator_user_id} does not exist`);
    }

    // Insert bill split record
    const result = await db.insert(billSplitsTable)
      .values({
        creator_user_id: input.creator_user_id,
        title: input.title,
        total_amount: input.total_amount.toString(), // Convert number to string for numeric column
        description: input.description || null
      })
      .returning()
      .execute();

    // Convert numeric fields back to numbers before returning
    const billSplit = result[0];
    return {
      ...billSplit,
      total_amount: parseFloat(billSplit.total_amount) // Convert string back to number
    };
  } catch (error) {
    console.error('Bill split creation failed:', error);
    throw error;
  }
};