import { db } from '../db';
import { transactionsTable } from '../db/schema';
import { type Transaction } from '../schema';
import { eq, and, desc, SQL } from 'drizzle-orm';

export const getTransactions = async (userId: number, accountId?: number): Promise<Transaction[]> => {
  try {
    // Build conditions array for filtering
    const conditions: SQL<unknown>[] = [];
    
    // Always filter by user_id for security
    conditions.push(eq(transactionsTable.user_id, userId));
    
    // Optionally filter by account_id
    if (accountId !== undefined) {
      conditions.push(eq(transactionsTable.account_id, accountId));
    }

    // Build complete query with all conditions
    const results = await db.select()
      .from(transactionsTable)
      .where(conditions.length === 1 ? conditions[0] : and(...conditions))
      .orderBy(desc(transactionsTable.transaction_date))
      .execute();

    // Convert numeric fields from strings to numbers
    return results.map(transaction => ({
      ...transaction,
      amount: parseFloat(transaction.amount)
    }));
  } catch (error) {
    console.error('Get transactions failed:', error);
    throw error;
  }
};