import { db } from '../db';
import { budgetsTable } from '../db/schema';
import { type Budget } from '../schema';
import { eq, and } from 'drizzle-orm';

export async function getBudgets(userId: number): Promise<Budget[]> {
  try {
    // Query all active budgets for the specified user
    const results = await db.select()
      .from(budgetsTable)
      .where(and(
        eq(budgetsTable.user_id, userId),
        eq(budgetsTable.is_active, true)
      ))
      .execute();

    // Convert numeric fields and date fields to correct types before returning
    return results.map(budget => ({
      ...budget,
      amount_limit: parseFloat(budget.amount_limit),
      start_date: new Date(budget.start_date),
      end_date: new Date(budget.end_date)
    }));
  } catch (error) {
    console.error('Failed to fetch budgets:', error);
    throw error;
  }
}