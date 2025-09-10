import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, accountsTable, transactionsTable } from '../db/schema';
import { getTransactions } from '../handlers/get_transactions';

describe('getTransactions', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Test users
  const testUser1 = {
    email: 'user1@example.com',
    name: 'Test User 1'
  };

  const testUser2 = {
    email: 'user2@example.com',
    name: 'Test User 2'
  };

  // Test accounts
  const testAccount1 = {
    name: 'Checking Account',
    account_type: 'checking' as const,
    balance: '1000.00',
    currency: 'USD',
    is_active: true
  };

  const testAccount2 = {
    name: 'Savings Account',
    account_type: 'savings' as const,
    balance: '5000.00',
    currency: 'USD',
    is_active: true
  };

  // Test transactions
  const testTransaction1 = {
    amount: '150.75',
    transaction_type: 'expense' as const,
    category: 'food' as const,
    description: 'Grocery shopping'
  };

  const testTransaction2 = {
    amount: '2000.00',
    transaction_type: 'income' as const,
    category: 'salary' as const,
    description: 'Monthly salary'
  };

  const testTransaction3 = {
    amount: '50.25',
    transaction_type: 'expense' as const,
    category: 'transport' as const,
    description: 'Gas station'
  };

  it('should return all transactions for a user', async () => {
    // Create test user
    const [user1] = await db.insert(usersTable)
      .values(testUser1)
      .returning()
      .execute();

    // Create test account
    const [account1] = await db.insert(accountsTable)
      .values({
        ...testAccount1,
        user_id: user1.id
      })
      .returning()
      .execute();

    // Create test transactions
    await db.insert(transactionsTable)
      .values([
        {
          ...testTransaction1,
          user_id: user1.id,
          account_id: account1.id
        },
        {
          ...testTransaction2,
          user_id: user1.id,
          account_id: account1.id
        }
      ])
      .execute();

    const result = await getTransactions(user1.id);

    expect(result).toHaveLength(2);
    
    // Check numeric conversion
    expect(typeof result[0].amount).toBe('number');
    expect(typeof result[1].amount).toBe('number');
    
    // Check field values (results are ordered by transaction_date desc)
    const amounts = result.map(t => t.amount).sort((a, b) => a - b);
    expect(amounts).toEqual([150.75, 2000.00]);
    
    expect(result[0].user_id).toBe(user1.id);
    expect(result[1].user_id).toBe(user1.id);
    expect(result[0].account_id).toBe(account1.id);
    expect(result[1].account_id).toBe(account1.id);
  });

  it('should filter transactions by account_id', async () => {
    // Create test user
    const [user1] = await db.insert(usersTable)
      .values(testUser1)
      .returning()
      .execute();

    // Create two test accounts
    const [account1, account2] = await db.insert(accountsTable)
      .values([
        {
          ...testAccount1,
          user_id: user1.id
        },
        {
          ...testAccount2,
          user_id: user1.id
        }
      ])
      .returning()
      .execute();

    // Create transactions in both accounts
    await db.insert(transactionsTable)
      .values([
        {
          ...testTransaction1,
          user_id: user1.id,
          account_id: account1.id
        },
        {
          ...testTransaction2,
          user_id: user1.id,
          account_id: account2.id
        },
        {
          ...testTransaction3,
          user_id: user1.id,
          account_id: account1.id
        }
      ])
      .execute();

    // Get transactions for account1 only
    const result = await getTransactions(user1.id, account1.id);

    expect(result).toHaveLength(2);
    result.forEach(transaction => {
      expect(transaction.account_id).toBe(account1.id);
      expect(transaction.user_id).toBe(user1.id);
      expect(typeof transaction.amount).toBe('number');
    });

    // Verify correct transactions are returned
    const amounts = result.map(t => t.amount).sort((a, b) => a - b);
    expect(amounts).toEqual([50.25, 150.75]);
  });

  it('should only return transactions for the specified user', async () => {
    // Create two test users
    const [user1, user2] = await db.insert(usersTable)
      .values([testUser1, testUser2])
      .returning()
      .execute();

    // Create accounts for both users
    const [account1, account2] = await db.insert(accountsTable)
      .values([
        {
          ...testAccount1,
          user_id: user1.id
        },
        {
          ...testAccount2,
          user_id: user2.id
        }
      ])
      .returning()
      .execute();

    // Create transactions for both users
    await db.insert(transactionsTable)
      .values([
        {
          ...testTransaction1,
          user_id: user1.id,
          account_id: account1.id
        },
        {
          ...testTransaction2,
          user_id: user2.id,
          account_id: account2.id
        }
      ])
      .execute();

    // Get transactions for user1 only
    const result = await getTransactions(user1.id);

    expect(result).toHaveLength(1);
    expect(result[0].user_id).toBe(user1.id);
    expect(result[0].amount).toBe(150.75);
    expect(result[0].description).toBe('Grocery shopping');
  });

  it('should return empty array when user has no transactions', async () => {
    // Create test user
    const [user1] = await db.insert(usersTable)
      .values(testUser1)
      .returning()
      .execute();

    const result = await getTransactions(user1.id);

    expect(result).toHaveLength(0);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should return empty array when account has no transactions', async () => {
    // Create test user
    const [user1] = await db.insert(usersTable)
      .values(testUser1)
      .returning()
      .execute();

    // Create test account but no transactions
    const [account1] = await db.insert(accountsTable)
      .values({
        ...testAccount1,
        user_id: user1.id
      })
      .returning()
      .execute();

    const result = await getTransactions(user1.id, account1.id);

    expect(result).toHaveLength(0);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should order transactions by transaction_date descending', async () => {
    // Create test user and account
    const [user1] = await db.insert(usersTable)
      .values(testUser1)
      .returning()
      .execute();

    const [account1] = await db.insert(accountsTable)
      .values({
        ...testAccount1,
        user_id: user1.id
      })
      .returning()
      .execute();

    // Create transactions with specific dates
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    await db.insert(transactionsTable)
      .values([
        {
          ...testTransaction1,
          user_id: user1.id,
          account_id: account1.id,
          transaction_date: weekAgo
        },
        {
          ...testTransaction2,
          user_id: user1.id,
          account_id: account1.id,
          transaction_date: now
        },
        {
          ...testTransaction3,
          user_id: user1.id,
          account_id: account1.id,
          transaction_date: yesterday
        }
      ])
      .execute();

    const result = await getTransactions(user1.id);

    expect(result).toHaveLength(3);
    
    // Check that results are ordered by transaction_date descending
    expect(result[0].transaction_date.getTime()).toBeGreaterThanOrEqual(result[1].transaction_date.getTime());
    expect(result[1].transaction_date.getTime()).toBeGreaterThanOrEqual(result[2].transaction_date.getTime());
    
    // Most recent transaction should be first
    expect(result[0].amount).toBe(2000.00); // testTransaction2 with 'now' date
    expect(result[2].amount).toBe(150.75); // testTransaction1 with 'weekAgo' date
  });

  it('should handle all transaction types and categories correctly', async () => {
    // Create test user and account
    const [user1] = await db.insert(usersTable)
      .values(testUser1)
      .returning()
      .execute();

    const [account1] = await db.insert(accountsTable)
      .values({
        ...testAccount1,
        user_id: user1.id
      })
      .returning()
      .execute();

    // Create transactions with different types and categories
    await db.insert(transactionsTable)
      .values([
        {
          amount: '100.50',
          transaction_type: 'income' as const,
          category: 'freelance' as const,
          description: 'Freelance work',
          user_id: user1.id,
          account_id: account1.id
        },
        {
          amount: '75.25',
          transaction_type: 'expense' as const,
          category: 'entertainment' as const,
          description: 'Movie tickets',
          user_id: user1.id,
          account_id: account1.id
        },
        {
          amount: '200.00',
          transaction_type: 'transfer' as const,
          category: 'other' as const,
          description: 'Transfer to savings',
          user_id: user1.id,
          account_id: account1.id
        }
      ])
      .execute();

    const result = await getTransactions(user1.id);

    expect(result).toHaveLength(3);
    
    // Check all transaction types are present
    const types = result.map(t => t.transaction_type).sort();
    expect(types).toEqual(['expense', 'income', 'transfer']);
    
    // Check all categories are present
    const categories = result.map(t => t.category).sort();
    expect(categories).toEqual(['entertainment', 'freelance', 'other']);
    
    // Verify numeric conversion for all amounts
    result.forEach(transaction => {
      expect(typeof transaction.amount).toBe('number');
    });
  });
});