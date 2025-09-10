import { db } from '../db';
import { billRemindersTable, usersTable } from '../db/schema';
import { type CreateBillReminderInput, type BillReminder } from '../schema';
import { eq } from 'drizzle-orm';

export const createBillReminder = async (input: CreateBillReminderInput): Promise<BillReminder> => {
  try {
    // Verify that the user exists
    const user = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (user.length === 0) {
      throw new Error(`User with id ${input.user_id} does not exist`);
    }

    // Insert bill reminder record
    const result = await db.insert(billRemindersTable)
      .values({
        user_id: input.user_id,
        title: input.title,
        description: input.description || null,
        amount: input.amount.toString(), // Convert number to string for numeric column
        due_date: input.due_date,
        category: input.category,
        status: 'pending', // Default status
        is_recurring: input.is_recurring || false, // Apply default if not provided
        recurrence_interval: input.recurrence_interval || null
      })
      .returning()
      .execute();

    // Convert numeric fields back to numbers before returning
    const billReminder = result[0];
    return {
      ...billReminder,
      amount: parseFloat(billReminder.amount) // Convert string back to number
    };
  } catch (error) {
    console.error('Bill reminder creation failed:', error);
    throw error;
  }
};