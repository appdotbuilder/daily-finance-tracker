import { db } from '../db';
import { budgetsTable } from '../db/schema';
import { type UpdateBudgetInput, type Budget } from '../schema';
import { eq } from 'drizzle-orm';

export const updateBudget = async (input: UpdateBudgetInput): Promise<Budget> => {
  try {
    // Build update object only with provided fields
    const updateData: Partial<typeof budgetsTable.$inferInsert> = {};
    
    if (input.amount_limit !== undefined) {
      updateData.amount_limit = input.amount_limit.toString();
    }
    
    if (input.period !== undefined) {
      updateData.period = input.period;
    }
    
    if (input.start_date !== undefined) {
      updateData.start_date = input.start_date.toISOString().split('T')[0];
    }
    
    if (input.end_date !== undefined) {
      updateData.end_date = input.end_date.toISOString().split('T')[0];
    }
    
    if (input.is_active !== undefined) {
      updateData.is_active = input.is_active;
    }

    // Always update the updated_at timestamp
    updateData.updated_at = new Date();

    // Update budget record
    const result = await db.update(budgetsTable)
      .set(updateData)
      .where(eq(budgetsTable.id, input.id))
      .returning()
      .execute();

    if (result.length === 0) {
      throw new Error(`Budget with id ${input.id} not found`);
    }

    // Convert numeric and date fields back to proper types before returning
    const budget = result[0];
    return {
      ...budget,
      amount_limit: parseFloat(budget.amount_limit),
      start_date: new Date(budget.start_date),
      end_date: new Date(budget.end_date)
    };
  } catch (error) {
    console.error('Budget update failed:', error);
    throw error;
  }
};