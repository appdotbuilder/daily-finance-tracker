import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, accountsTable, transactionsTable } from '../db/schema';
import { type FinancialReportInput } from '../schema';
import { generateFinancialReport } from '../handlers/generate_financial_report';

describe('generateFinancialReport', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should generate basic financial report with income and expenses', async () => {
    // Create test user
    const [user] = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        name: 'Test User'
      })
      .returning()
      .execute();

    // Create test account
    const [account] = await db.insert(accountsTable)
      .values({
        user_id: user.id,
        name: 'Test Account',
        account_type: 'checking',
        balance: '1000.00',
        currency: 'USD',
        is_active: true
      })
      .returning()
      .execute();

    // Create test transactions
    await db.insert(transactionsTable)
      .values([
        {
          user_id: user.id,
          account_id: account.id,
          amount: '2000.00',
          transaction_type: 'income',
          category: 'salary',
          description: 'Monthly salary',
          transaction_date: new Date('2024-01-15')
        },
        {
          user_id: user.id,
          account_id: account.id,
          amount: '500.00',
          transaction_type: 'expense',
          category: 'food',
          description: 'Groceries',
          transaction_date: new Date('2024-01-20')
        },
        {
          user_id: user.id,
          account_id: account.id,
          amount: '300.00',
          transaction_type: 'expense',
          category: 'transport',
          description: 'Gas',
          transaction_date: new Date('2024-01-25')
        }
      ])
      .execute();

    const input: FinancialReportInput = {
      user_id: user.id,
      start_date: new Date('2024-01-01'),
      end_date: new Date('2024-01-31')
    };

    const result = await generateFinancialReport(input);

    // Verify totals
    expect(result.total_income).toEqual(2000);
    expect(result.total_expenses).toEqual(800);
    expect(result.net_amount).toEqual(1200);
    expect(result.transactions_count).toEqual(3);

    // Verify category breakdown
    expect(result.category_breakdown).toHaveLength(3);
    
    const salaryBreakdown = result.category_breakdown.find(c => c.category === 'salary');
    expect(salaryBreakdown?.amount).toEqual(2000);
    expect(salaryBreakdown?.count).toEqual(1);

    const foodBreakdown = result.category_breakdown.find(c => c.category === 'food');
    expect(foodBreakdown?.amount).toEqual(500);
    expect(foodBreakdown?.count).toEqual(1);

    const transportBreakdown = result.category_breakdown.find(c => c.category === 'transport');
    expect(transportBreakdown?.amount).toEqual(300);
    expect(transportBreakdown?.count).toEqual(1);
  });

  it('should filter by date range correctly', async () => {
    // Create test user and account
    const [user] = await db.insert(usersTable)
      .values({ email: 'test@example.com', name: 'Test User' })
      .returning()
      .execute();

    const [account] = await db.insert(accountsTable)
      .values({
        user_id: user.id,
        name: 'Test Account',
        account_type: 'checking',
        balance: '1000.00'
      })
      .returning()
      .execute();

    // Create transactions in different months
    await db.insert(transactionsTable)
      .values([
        {
          user_id: user.id,
          account_id: account.id,
          amount: '1000.00',
          transaction_type: 'income',
          category: 'salary',
          transaction_date: new Date('2024-01-15')
        },
        {
          user_id: user.id,
          account_id: account.id,
          amount: '500.00',
          transaction_type: 'expense',
          category: 'food',
          transaction_date: new Date('2024-02-15')
        }
      ])
      .execute();

    // Query only January transactions
    const input: FinancialReportInput = {
      user_id: user.id,
      start_date: new Date('2024-01-01'),
      end_date: new Date('2024-01-31')
    };

    const result = await generateFinancialReport(input);

    expect(result.total_income).toEqual(1000);
    expect(result.total_expenses).toEqual(0);
    expect(result.transactions_count).toEqual(1);
    expect(result.category_breakdown).toHaveLength(1);
  });

  it('should filter by category when specified', async () => {
    // Create test user and account
    const [user] = await db.insert(usersTable)
      .values({ email: 'test@example.com', name: 'Test User' })
      .returning()
      .execute();

    const [account] = await db.insert(accountsTable)
      .values({
        user_id: user.id,
        name: 'Test Account',
        account_type: 'checking',
        balance: '1000.00'
      })
      .returning()
      .execute();

    // Create transactions with different categories
    await db.insert(transactionsTable)
      .values([
        {
          user_id: user.id,
          account_id: account.id,
          amount: '500.00',
          transaction_type: 'expense',
          category: 'food',
          transaction_date: new Date('2024-01-15')
        },
        {
          user_id: user.id,
          account_id: account.id,
          amount: '300.00',
          transaction_type: 'expense',
          category: 'transport',
          transaction_date: new Date('2024-01-20')
        }
      ])
      .execute();

    // Query only food category
    const input: FinancialReportInput = {
      user_id: user.id,
      start_date: new Date('2024-01-01'),
      end_date: new Date('2024-01-31'),
      category: 'food'
    };

    const result = await generateFinancialReport(input);

    expect(result.total_expenses).toEqual(500);
    expect(result.transactions_count).toEqual(1);
    expect(result.category_breakdown).toHaveLength(1);
    expect(result.category_breakdown[0].category).toEqual('food');
  });

  it('should filter by account when specified', async () => {
    // Create test user
    const [user] = await db.insert(usersTable)
      .values({ email: 'test@example.com', name: 'Test User' })
      .returning()
      .execute();

    // Create two accounts
    const [account1] = await db.insert(accountsTable)
      .values({
        user_id: user.id,
        name: 'Account 1',
        account_type: 'checking',
        balance: '1000.00'
      })
      .returning()
      .execute();

    const [account2] = await db.insert(accountsTable)
      .values({
        user_id: user.id,
        name: 'Account 2',
        account_type: 'savings',
        balance: '2000.00'
      })
      .returning()
      .execute();

    // Create transactions in both accounts
    await db.insert(transactionsTable)
      .values([
        {
          user_id: user.id,
          account_id: account1.id,
          amount: '500.00',
          transaction_type: 'expense',
          category: 'food',
          transaction_date: new Date('2024-01-15')
        },
        {
          user_id: user.id,
          account_id: account2.id,
          amount: '1000.00',
          transaction_type: 'income',
          category: 'salary',
          transaction_date: new Date('2024-01-20')
        }
      ])
      .execute();

    // Query only account1
    const input: FinancialReportInput = {
      user_id: user.id,
      start_date: new Date('2024-01-01'),
      end_date: new Date('2024-01-31'),
      account_id: account1.id
    };

    const result = await generateFinancialReport(input);

    expect(result.total_income).toEqual(0);
    expect(result.total_expenses).toEqual(500);
    expect(result.transactions_count).toEqual(1);
  });

  it('should handle transfer transactions correctly', async () => {
    // Create test user and account
    const [user] = await db.insert(usersTable)
      .values({ email: 'test@example.com', name: 'Test User' })
      .returning()
      .execute();

    const [account] = await db.insert(accountsTable)
      .values({
        user_id: user.id,
        name: 'Test Account',
        account_type: 'checking',
        balance: '1000.00'
      })
      .returning()
      .execute();

    // Create different transaction types
    await db.insert(transactionsTable)
      .values([
        {
          user_id: user.id,
          account_id: account.id,
          amount: '1000.00',
          transaction_type: 'income',
          category: 'salary',
          transaction_date: new Date('2024-01-15')
        },
        {
          user_id: user.id,
          account_id: account.id,
          amount: '500.00',
          transaction_type: 'expense',
          category: 'food',
          transaction_date: new Date('2024-01-20')
        },
        {
          user_id: user.id,
          account_id: account.id,
          amount: '200.00',
          transaction_type: 'transfer',
          category: 'other',
          transaction_date: new Date('2024-01-25')
        }
      ])
      .execute();

    const input: FinancialReportInput = {
      user_id: user.id,
      start_date: new Date('2024-01-01'),
      end_date: new Date('2024-01-31')
    };

    const result = await generateFinancialReport(input);

    // Transfer should not affect income/expense totals
    expect(result.total_income).toEqual(1000);
    expect(result.total_expenses).toEqual(500);
    expect(result.net_amount).toEqual(500);
    expect(result.transactions_count).toEqual(3);

    // But should appear in category breakdown
    const transferBreakdown = result.category_breakdown.find(c => c.category === 'other');
    expect(transferBreakdown?.amount).toEqual(200);
    expect(transferBreakdown?.count).toEqual(1);
  });

  it('should return empty report for user with no transactions', async () => {
    // Create test user and account but no transactions
    const [user] = await db.insert(usersTable)
      .values({ email: 'test@example.com', name: 'Test User' })
      .returning()
      .execute();

    const input: FinancialReportInput = {
      user_id: user.id,
      start_date: new Date('2024-01-01'),
      end_date: new Date('2024-01-31')
    };

    const result = await generateFinancialReport(input);

    expect(result.total_income).toEqual(0);
    expect(result.total_expenses).toEqual(0);
    expect(result.net_amount).toEqual(0);
    expect(result.transactions_count).toEqual(0);
    expect(result.category_breakdown).toHaveLength(0);
  });

  it('should handle multiple transactions in same category', async () => {
    // Create test user and account
    const [user] = await db.insert(usersTable)
      .values({ email: 'test@example.com', name: 'Test User' })
      .returning()
      .execute();

    const [account] = await db.insert(accountsTable)
      .values({
        user_id: user.id,
        name: 'Test Account',
        account_type: 'checking',
        balance: '1000.00'
      })
      .returning()
      .execute();

    // Create multiple food transactions
    await db.insert(transactionsTable)
      .values([
        {
          user_id: user.id,
          account_id: account.id,
          amount: '100.00',
          transaction_type: 'expense',
          category: 'food',
          transaction_date: new Date('2024-01-15')
        },
        {
          user_id: user.id,
          account_id: account.id,
          amount: '150.00',
          transaction_type: 'expense',
          category: 'food',
          transaction_date: new Date('2024-01-20')
        },
        {
          user_id: user.id,
          account_id: account.id,
          amount: '75.00',
          transaction_type: 'expense',
          category: 'food',
          transaction_date: new Date('2024-01-25')
        }
      ])
      .execute();

    const input: FinancialReportInput = {
      user_id: user.id,
      start_date: new Date('2024-01-01'),
      end_date: new Date('2024-01-31')
    };

    const result = await generateFinancialReport(input);

    expect(result.total_expenses).toEqual(325);
    expect(result.transactions_count).toEqual(3);
    expect(result.category_breakdown).toHaveLength(1);

    const foodBreakdown = result.category_breakdown[0];
    expect(foodBreakdown.category).toEqual('food');
    expect(foodBreakdown.amount).toEqual(325);
    expect(foodBreakdown.count).toEqual(3);
  });
});