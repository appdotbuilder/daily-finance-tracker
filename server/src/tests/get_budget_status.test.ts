import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, accountsTable, budgetsTable, transactionsTable } from '../db/schema';
import { getBudgetStatus } from '../handlers/get_budget_status';

describe('getBudgetStatus', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when no budgets exist', async () => {
    // Create user
    const userResult = await db.insert(usersTable)
      .values({
        name: 'Test User',
        email: 'test@example.com'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    const result = await getBudgetStatus(userId);

    expect(result).toEqual([]);
  });

  it('should return empty array when no active budgets exist', async () => {
    // Create user
    const userResult = await db.insert(usersTable)
      .values({
        name: 'Test User',
        email: 'test@example.com'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create inactive budget
    const startDate = new Date('2024-01-01');
    const endDate = new Date('2024-01-31');

    await db.insert(budgetsTable)
      .values({
        user_id: userId,
        category: 'food',
        amount_limit: '500.00',
        period: 'monthly',
        start_date: startDate.toISOString().split('T')[0],
        end_date: endDate.toISOString().split('T')[0],
        is_active: false
      })
      .execute();

    const result = await getBudgetStatus(userId);

    expect(result).toEqual([]);
  });

  it('should calculate budget status with no spending', async () => {
    // Create user
    const userResult = await db.insert(usersTable)
      .values({
        name: 'Test User',
        email: 'test@example.com'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create budget that covers current date
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(1); // First day of current month
    const endDate = new Date(today);
    endDate.setMonth(endDate.getMonth() + 1);
    endDate.setDate(0); // Last day of current month

    await db.insert(budgetsTable)
      .values({
        user_id: userId,
        category: 'food',
        amount_limit: '500.00',
        period: 'monthly',
        start_date: startDate.toISOString().split('T')[0],
        end_date: endDate.toISOString().split('T')[0],
        is_active: true
      })
      .execute();

    const result = await getBudgetStatus(userId);

    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({
      category: 'food',
      budget_limit: 500,
      spent_amount: 0,
      remaining_amount: 500,
      percentage_used: 0,
      is_exceeded: false
    });
  });

  it('should calculate budget status with spending within limit', async () => {
    // Create user
    const userResult = await db.insert(usersTable)
      .values({
        name: 'Test User',
        email: 'test@example.com'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create account
    const accountResult = await db.insert(accountsTable)
      .values({
        user_id: userId,
        name: 'Test Account',
        account_type: 'checking',
        balance: '1000.00',
        currency: 'USD',
        is_active: true
      })
      .returning()
      .execute();

    const accountId = accountResult[0].id;

    // Create budget that covers current date
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(1); // First day of current month
    const endDate = new Date(today);
    endDate.setMonth(endDate.getMonth() + 1);
    endDate.setDate(0); // Last day of current month

    await db.insert(budgetsTable)
      .values({
        user_id: userId,
        category: 'food',
        amount_limit: '500.00',
        period: 'monthly',
        start_date: startDate.toISOString().split('T')[0],
        end_date: endDate.toISOString().split('T')[0],
        is_active: true
      })
      .execute();

    // Create transactions within budget period
    await db.insert(transactionsTable)
      .values([
        {
          user_id: userId,
          account_id: accountId,
          amount: '100.50',
          transaction_type: 'expense',
          category: 'food',
          description: 'Groceries',
          transaction_date: today
        },
        {
          user_id: userId,
          account_id: accountId,
          amount: '75.25',
          transaction_type: 'expense',
          category: 'food',
          description: 'Restaurant',
          transaction_date: today
        }
      ])
      .execute();

    const result = await getBudgetStatus(userId);

    expect(result).toHaveLength(1);
    expect(result[0].category).toBe('food');
    expect(result[0].budget_limit).toBe(500);
    expect(result[0].spent_amount).toBe(175.75);
    expect(result[0].remaining_amount).toBe(324.25);
    expect(result[0].percentage_used).toBe(35.15);
    expect(result[0].is_exceeded).toBe(false);
  });

  it('should calculate budget status with spending exceeding limit', async () => {
    // Create user
    const userResult = await db.insert(usersTable)
      .values({
        name: 'Test User',
        email: 'test@example.com'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create account
    const accountResult = await db.insert(accountsTable)
      .values({
        user_id: userId,
        name: 'Test Account',
        account_type: 'checking',
        balance: '1000.00',
        currency: 'USD',
        is_active: true
      })
      .returning()
      .execute();

    const accountId = accountResult[0].id;

    // Create budget that covers current date
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(1); // First day of current month
    const endDate = new Date(today);
    endDate.setMonth(endDate.getMonth() + 1);
    endDate.setDate(0); // Last day of current month

    await db.insert(budgetsTable)
      .values({
        user_id: userId,
        category: 'food',
        amount_limit: '300.00',
        period: 'monthly',
        start_date: startDate.toISOString().split('T')[0],
        end_date: endDate.toISOString().split('T')[0],
        is_active: true
      })
      .execute();

    // Create transactions that exceed budget
    await db.insert(transactionsTable)
      .values([
        {
          user_id: userId,
          account_id: accountId,
          amount: '200.00',
          transaction_type: 'expense',
          category: 'food',
          description: 'Groceries',
          transaction_date: today
        },
        {
          user_id: userId,
          account_id: accountId,
          amount: '150.00',
          transaction_type: 'expense',
          category: 'food',
          description: 'Restaurant',
          transaction_date: today
        }
      ])
      .execute();

    const result = await getBudgetStatus(userId);

    expect(result).toHaveLength(1);
    expect(result[0].category).toBe('food');
    expect(result[0].budget_limit).toBe(300);
    expect(result[0].spent_amount).toBe(350);
    expect(result[0].remaining_amount).toBe(-50);
    expect(result[0].percentage_used).toBe(116.67);
    expect(result[0].is_exceeded).toBe(true);
  });

  it('should filter by category when specified', async () => {
    // Create user
    const userResult = await db.insert(usersTable)
      .values({
        name: 'Test User',
        email: 'test@example.com'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create budget that covers current date
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(1); // First day of current month
    const endDate = new Date(today);
    endDate.setMonth(endDate.getMonth() + 1);
    endDate.setDate(0); // Last day of current month

    // Create multiple budgets
    await db.insert(budgetsTable)
      .values([
        {
          user_id: userId,
          category: 'food',
          amount_limit: '500.00',
          period: 'monthly',
          start_date: startDate.toISOString().split('T')[0],
          end_date: endDate.toISOString().split('T')[0],
          is_active: true
        },
        {
          user_id: userId,
          category: 'transport',
          amount_limit: '200.00',
          period: 'monthly',
          start_date: startDate.toISOString().split('T')[0],
          end_date: endDate.toISOString().split('T')[0],
          is_active: true
        }
      ])
      .execute();

    const result = await getBudgetStatus(userId, 'food');

    expect(result).toHaveLength(1);
    expect(result[0].category).toBe('food');
    expect(result[0].budget_limit).toBe(500);
  });

  it('should only include expense transactions in spending calculation', async () => {
    // Create user
    const userResult = await db.insert(usersTable)
      .values({
        name: 'Test User',
        email: 'test@example.com'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create account
    const accountResult = await db.insert(accountsTable)
      .values({
        user_id: userId,
        name: 'Test Account',
        account_type: 'checking',
        balance: '1000.00',
        currency: 'USD',
        is_active: true
      })
      .returning()
      .execute();

    const accountId = accountResult[0].id;

    // Create budget that covers current date
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(1); // First day of current month
    const endDate = new Date(today);
    endDate.setMonth(endDate.getMonth() + 1);
    endDate.setDate(0); // Last day of current month

    await db.insert(budgetsTable)
      .values({
        user_id: userId,
        category: 'salary',
        amount_limit: '500.00',
        period: 'monthly',
        start_date: startDate.toISOString().split('T')[0],
        end_date: endDate.toISOString().split('T')[0],
        is_active: true
      })
      .execute();

    // Create both income and expense transactions
    await db.insert(transactionsTable)
      .values([
        {
          user_id: userId,
          account_id: accountId,
          amount: '100.00',
          transaction_type: 'expense',
          category: 'salary',
          description: 'Expense transaction',
          transaction_date: today
        },
        {
          user_id: userId,
          account_id: accountId,
          amount: '1000.00',
          transaction_type: 'income',
          category: 'salary',
          description: 'Income transaction',
          transaction_date: today
        }
      ])
      .execute();

    const result = await getBudgetStatus(userId);

    expect(result).toHaveLength(1);
    expect(result[0].category).toBe('salary');
    expect(result[0].budget_limit).toBe(500);
    expect(result[0].spent_amount).toBe(100); // Only expense should count
    expect(result[0].remaining_amount).toBe(400);
    expect(result[0].is_exceeded).toBe(false);
  });

  it('should only include transactions within budget period', async () => {
    // Create user
    const userResult = await db.insert(usersTable)
      .values({
        name: 'Test User',
        email: 'test@example.com'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create account
    const accountResult = await db.insert(accountsTable)
      .values({
        user_id: userId,
        name: 'Test Account',
        account_type: 'checking',
        balance: '1000.00',
        currency: 'USD',
        is_active: true
      })
      .returning()
      .execute();

    const accountId = accountResult[0].id;

    // Create budget for January 2024
    const startDate = new Date('2024-01-01');
    const endDate = new Date('2024-01-31');

    await db.insert(budgetsTable)
      .values({
        user_id: userId,
        category: 'food',
        amount_limit: '500.00',
        period: 'monthly',
        start_date: startDate.toISOString().split('T')[0],
        end_date: endDate.toISOString().split('T')[0],
        is_active: true
      })
      .execute();

    // Create transactions - some inside, some outside budget period
    await db.insert(transactionsTable)
      .values([
        {
          user_id: userId,
          account_id: accountId,
          amount: '100.00',
          transaction_type: 'expense',
          category: 'food',
          description: 'Within period',
          transaction_date: new Date('2024-01-15')
        },
        {
          user_id: userId,
          account_id: accountId,
          amount: '200.00',
          transaction_type: 'expense',
          category: 'food',
          description: 'Outside period',
          transaction_date: new Date('2024-02-15')
        }
      ])
      .execute();

    const result = await getBudgetStatus(userId);

    expect(result).toHaveLength(1);
    expect(result[0].category).toBe('food');
    expect(result[0].budget_limit).toBe(500);
    // Should only count transactions within the budget period (which is in the past)
    // Since current date is not within Jan 2024, spent_amount should be 0
    expect(result[0].spent_amount).toBe(0);
    expect(result[0].remaining_amount).toBe(500);
    expect(result[0].is_exceeded).toBe(false);
  });

  it('should handle multiple budgets for different categories', async () => {
    // Create user
    const userResult = await db.insert(usersTable)
      .values({
        name: 'Test User',
        email: 'test@example.com'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create account
    const accountResult = await db.insert(accountsTable)
      .values({
        user_id: userId,
        name: 'Test Account',
        account_type: 'checking',
        balance: '1000.00',
        currency: 'USD',
        is_active: true
      })
      .returning()
      .execute();

    const accountId = accountResult[0].id;

    // Create budget that covers current date
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(1); // First day of current month
    const endDate = new Date(today);
    endDate.setMonth(endDate.getMonth() + 1);
    endDate.setDate(0); // Last day of current month

    // Create multiple budgets
    await db.insert(budgetsTable)
      .values([
        {
          user_id: userId,
          category: 'food',
          amount_limit: '500.00',
          period: 'monthly',
          start_date: startDate.toISOString().split('T')[0],
          end_date: endDate.toISOString().split('T')[0],
          is_active: true
        },
        {
          user_id: userId,
          category: 'transport',
          amount_limit: '200.00',
          period: 'monthly',
          start_date: startDate.toISOString().split('T')[0],
          end_date: endDate.toISOString().split('T')[0],
          is_active: true
        }
      ])
      .execute();

    // Create transactions for both categories
    await db.insert(transactionsTable)
      .values([
        {
          user_id: userId,
          account_id: accountId,
          amount: '150.00',
          transaction_type: 'expense',
          category: 'food',
          description: 'Food expense',
          transaction_date: today
        },
        {
          user_id: userId,
          account_id: accountId,
          amount: '50.00',
          transaction_type: 'expense',
          category: 'transport',
          description: 'Transport expense',
          transaction_date: today
        }
      ])
      .execute();

    const result = await getBudgetStatus(userId);

    expect(result).toHaveLength(2);
    
    const foodBudget = result.find(b => b.category === 'food');
    const transportBudget = result.find(b => b.category === 'transport');

    expect(foodBudget).toBeDefined();
    expect(foodBudget?.budget_limit).toBe(500);
    expect(foodBudget?.spent_amount).toBe(150);
    expect(foodBudget?.remaining_amount).toBe(350);

    expect(transportBudget).toBeDefined();
    expect(transportBudget?.budget_limit).toBe(200);
    expect(transportBudget?.spent_amount).toBe(50);
    expect(transportBudget?.remaining_amount).toBe(150);
  });
});