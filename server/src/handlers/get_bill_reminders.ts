import { db } from '../db';
import { billRemindersTable } from '../db/schema';
import { type BillReminder, type ReminderStatus } from '../schema';
import { eq, and, gte, lte, SQL } from 'drizzle-orm';

interface GetBillRemindersFilters {
  status?: ReminderStatus;
  startDate?: Date;
  endDate?: Date;
}

export async function getBillReminders(
  userId: number, 
  filters: GetBillRemindersFilters = {}
): Promise<BillReminder[]> {
  try {
    // Build conditions array
    const conditions: SQL<unknown>[] = [eq(billRemindersTable.user_id, userId)];

    if (filters.status) {
      conditions.push(eq(billRemindersTable.status, filters.status));
    }

    if (filters.startDate) {
      conditions.push(gte(billRemindersTable.due_date, filters.startDate));
    }

    if (filters.endDate) {
      conditions.push(lte(billRemindersTable.due_date, filters.endDate));
    }

    // Build and execute query
    const results = await db.select()
      .from(billRemindersTable)
      .where(and(...conditions))
      .execute();

    // Convert numeric fields back to numbers
    return results.map(reminder => ({
      ...reminder,
      amount: parseFloat(reminder.amount)
    }));
  } catch (error) {
    console.error('Get bill reminders failed:', error);
    throw error;
  }
}