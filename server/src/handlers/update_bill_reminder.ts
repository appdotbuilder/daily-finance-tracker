import { db } from '../db';
import { billRemindersTable } from '../db/schema';
import { type UpdateBillReminderInput, type BillReminder } from '../schema';
import { eq } from 'drizzle-orm';

export const updateBillReminder = async (input: UpdateBillReminderInput): Promise<BillReminder> => {
  try {
    // Build update object with only provided fields
    const updateData: any = {
      updated_at: new Date()
    };

    if (input.title !== undefined) {
      updateData.title = input.title;
    }

    if (input.description !== undefined) {
      updateData.description = input.description;
    }

    if (input.amount !== undefined) {
      updateData.amount = input.amount.toString(); // Convert number to string for numeric column
    }

    if (input.due_date !== undefined) {
      updateData.due_date = input.due_date;
    }

    if (input.category !== undefined) {
      updateData.category = input.category;
    }

    if (input.status !== undefined) {
      updateData.status = input.status;
    }

    if (input.is_recurring !== undefined) {
      updateData.is_recurring = input.is_recurring;
    }

    if (input.recurrence_interval !== undefined) {
      updateData.recurrence_interval = input.recurrence_interval;
    }

    // Update the bill reminder record
    const result = await db.update(billRemindersTable)
      .set(updateData)
      .where(eq(billRemindersTable.id, input.id))
      .returning()
      .execute();

    if (result.length === 0) {
      throw new Error(`Bill reminder with id ${input.id} not found`);
    }

    // Convert numeric fields back to numbers before returning
    const billReminder = result[0];
    return {
      ...billReminder,
      amount: parseFloat(billReminder.amount) // Convert string back to number
    };
  } catch (error) {
    console.error('Bill reminder update failed:', error);
    throw error;
  }
};