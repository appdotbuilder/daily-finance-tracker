import { db } from '../db';
import { budgetsTable, usersTable } from '../db/schema';
import { type CreateBudgetInput, type Budget } from '../schema';
import { eq } from 'drizzle-orm';

export const createBudget = async (input: CreateBudgetInput): Promise<Budget> => {
  try {
    // Verify that the user exists before creating the budget
    const user = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (user.length === 0) {
      throw new Error(`User with id ${input.user_id} does not exist`);
    }

    // Insert budget record
    const result = await db.insert(budgetsTable)
      .values({
        user_id: input.user_id,
        category: input.category,
        amount_limit: input.amount_limit.toString(), // Convert number to string for numeric column
        period: input.period,
        start_date: input.start_date.toISOString().split('T')[0], // Convert to YYYY-MM-DD format for date column
        end_date: input.end_date.toISOString().split('T')[0], // Convert to YYYY-MM-DD format for date column
        is_active: input.is_active // Zod default applies here (true)
      })
      .returning()
      .execute();

    // Convert numeric and date fields back to proper types before returning
    const budget = result[0];
    return {
      ...budget,
      amount_limit: parseFloat(budget.amount_limit), // Convert string back to number
      start_date: new Date(budget.start_date), // Convert string back to Date
      end_date: new Date(budget.end_date) // Convert string back to Date
    };
  } catch (error) {
    console.error('Budget creation failed:', error);
    throw error;
  }
};