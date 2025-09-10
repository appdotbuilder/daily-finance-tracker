import { db } from '../db';
import { budgetsTable, transactionsTable } from '../db/schema';
import { type CategoryType } from '../schema';
import { eq, and, gte, lte, sum, SQL } from 'drizzle-orm';

export type BudgetStatus = {
    category: CategoryType;
    budget_limit: number;
    spent_amount: number;
    remaining_amount: number;
    percentage_used: number;
    is_exceeded: boolean;
};

export async function getBudgetStatus(userId: number, category?: CategoryType): Promise<BudgetStatus[]> {
    try {
        // Build conditions for budget query
        const budgetConditions: SQL<unknown>[] = [
            eq(budgetsTable.user_id, userId),
            eq(budgetsTable.is_active, true)
        ];

        if (category) {
            budgetConditions.push(eq(budgetsTable.category, category));
        }

        // Get active budgets for the user
        const budgets = await db.select()
            .from(budgetsTable)
            .where(and(...budgetConditions))
            .execute();

        if (budgets.length === 0) {
            return [];
        }

        const budgetStatuses: BudgetStatus[] = [];

        // Calculate status for each budget
        for (const budget of budgets) {
            const currentDate = new Date();
            
            // Check if current date is within budget period
            const startDate = new Date(budget.start_date);
            const endDate = new Date(budget.end_date);
            
            let spentAmount = 0;

            // Only calculate spent amount if we're within the budget period
            if (currentDate >= startDate && currentDate <= endDate) {
                // Get total spending for this category within the budget period
                const spentResult = await db.select({
                    total: sum(transactionsTable.amount)
                })
                .from(transactionsTable)
                .where(and(
                    eq(transactionsTable.user_id, userId),
                    eq(transactionsTable.category, budget.category),
                    eq(transactionsTable.transaction_type, 'expense'),
                    gte(transactionsTable.transaction_date, startDate),
                    lte(transactionsTable.transaction_date, endDate)
                ))
                .execute();

                // Handle potential null result from sum aggregation
                const totalSpent = spentResult[0]?.total;
                spentAmount = totalSpent ? parseFloat(totalSpent) : 0;
            }

            const budgetLimit = parseFloat(budget.amount_limit);
            const remainingAmount = budgetLimit - spentAmount;
            const percentageUsed = budgetLimit > 0 ? (spentAmount / budgetLimit) * 100 : 0;
            const isExceeded = spentAmount > budgetLimit;

            budgetStatuses.push({
                category: budget.category,
                budget_limit: budgetLimit,
                spent_amount: spentAmount,
                remaining_amount: remainingAmount,
                percentage_used: Math.round(percentageUsed * 100) / 100, // Round to 2 decimal places
                is_exceeded: isExceeded
            });
        }

        return budgetStatuses;
    } catch (error) {
        console.error('Budget status calculation failed:', error);
        throw error;
    }
}