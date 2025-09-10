import { db } from '../db';
import { transactionsTable } from '../db/schema';
import { type FinancialReportInput, type FinancialSummary } from '../schema';
import { eq, and, gte, lte, SQL } from 'drizzle-orm';

export async function generateFinancialReport(input: FinancialReportInput): Promise<FinancialSummary> {
  try {
    // Build query conditions
    const conditions: SQL<unknown>[] = [
      eq(transactionsTable.user_id, input.user_id),
      gte(transactionsTable.transaction_date, input.start_date),
      lte(transactionsTable.transaction_date, input.end_date)
    ];

    // Add optional filters
    if (input.category) {
      conditions.push(eq(transactionsTable.category, input.category));
    }

    if (input.account_id) {
      conditions.push(eq(transactionsTable.account_id, input.account_id));
    }

    // Execute query to get all transactions in the period
    const transactions = await db.select()
      .from(transactionsTable)
      .where(and(...conditions))
      .execute();

    // Initialize totals
    let totalIncome = 0;
    let totalExpenses = 0;
    const categoryBreakdown: Record<string, { amount: number; count: number }> = {};

    // Process transactions
    for (const transaction of transactions) {
      const amount = parseFloat(transaction.amount);
      
      // Aggregate by transaction type
      if (transaction.transaction_type === 'income') {
        totalIncome += amount;
      } else if (transaction.transaction_type === 'expense') {
        totalExpenses += amount;
      }
      // Note: 'transfer' transactions don't affect income/expense totals

      // Aggregate by category
      const category = transaction.category;
      if (!categoryBreakdown[category]) {
        categoryBreakdown[category] = { amount: 0, count: 0 };
      }
      categoryBreakdown[category].amount += amount;
      categoryBreakdown[category].count += 1;
    }

    // Calculate net amount
    const netAmount = totalIncome - totalExpenses;

    // Convert category breakdown to array format
    const categoryBreakdownArray = Object.entries(categoryBreakdown).map(([category, data]) => ({
      category: category as any, // Type assertion for category enum
      amount: data.amount,
      count: data.count
    }));

    return {
      total_income: totalIncome,
      total_expenses: totalExpenses,
      net_amount: netAmount,
      transactions_count: transactions.length,
      category_breakdown: categoryBreakdownArray
    };
  } catch (error) {
    console.error('Financial report generation failed:', error);
    throw error;
  }
}