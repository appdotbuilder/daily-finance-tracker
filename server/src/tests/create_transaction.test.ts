import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, accountsTable, transactionsTable } from '../db/schema';
import { type CreateTransactionInput } from '../schema';
import { createTransaction } from '../handlers/create_transaction';
import { eq } from 'drizzle-orm';

// Test data
const testUser = {
  email: 'test@example.com',
  name: 'Test User'
};

const testAccount = {
  name: 'Test Checking Account',
  account_type: 'checking' as const,
  balance: 1000,
  currency: 'USD',
  is_active: true
};

const testTransactionInput: CreateTransactionInput = {
  user_id: 1, // Will be updated after user creation
  account_id: 1, // Will be updated after account creation
  amount: 250.75,
  transaction_type: 'expense',
  category: 'food',
  description: 'Grocery shopping',
  transaction_date: new Date('2024-01-15T10:00:00Z')
};

describe('createTransaction', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create an expense transaction and update account balance', async () => {
    // Create prerequisite user and account
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    const accountResult = await db.insert(accountsTable)
      .values({
        ...testAccount,
        user_id: userId,
        balance: testAccount.balance.toString()
      })
      .returning()
      .execute();
    const accountId = accountResult[0].id;

    // Create transaction input
    const input: CreateTransactionInput = {
      ...testTransactionInput,
      user_id: userId,
      account_id: accountId
    };

    const result = await createTransaction(input);

    // Verify transaction fields
    expect(result.id).toBeDefined();
    expect(result.user_id).toEqual(userId);
    expect(result.account_id).toEqual(accountId);
    expect(result.amount).toEqual(250.75);
    expect(typeof result.amount).toBe('number');
    expect(result.transaction_type).toEqual('expense');
    expect(result.category).toEqual('food');
    expect(result.description).toEqual('Grocery shopping');
    expect(result.transaction_date).toBeInstanceOf(Date);
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);

    // Verify transaction was saved to database
    const savedTransactions = await db.select()
      .from(transactionsTable)
      .where(eq(transactionsTable.id, result.id))
      .execute();

    expect(savedTransactions).toHaveLength(1);
    expect(parseFloat(savedTransactions[0].amount)).toEqual(250.75);

    // Verify account balance was updated (1000 - 250.75 = 749.25)
    const updatedAccount = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, accountId))
      .execute();

    expect(parseFloat(updatedAccount[0].balance)).toEqual(749.25);
  });

  it('should create an income transaction and update account balance', async () => {
    // Create prerequisite user and account
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    const accountResult = await db.insert(accountsTable)
      .values({
        ...testAccount,
        user_id: userId,
        balance: testAccount.balance.toString()
      })
      .returning()
      .execute();
    const accountId = accountResult[0].id;

    // Create income transaction
    const input: CreateTransactionInput = {
      user_id: userId,
      account_id: accountId,
      amount: 1500,
      transaction_type: 'income',
      category: 'salary',
      description: 'Monthly salary',
      transaction_date: new Date('2024-01-01T09:00:00Z')
    };

    const result = await createTransaction(input);

    // Verify transaction
    expect(result.transaction_type).toEqual('income');
    expect(result.amount).toEqual(1500);
    expect(result.category).toEqual('salary');

    // Verify account balance was updated (1000 + 1500 = 2500)
    const updatedAccount = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, accountId))
      .execute();

    expect(parseFloat(updatedAccount[0].balance)).toEqual(2500);
  });

  it('should create a transfer transaction and update account balance', async () => {
    // Create prerequisite user and account
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    const accountResult = await db.insert(accountsTable)
      .values({
        ...testAccount,
        user_id: userId,
        balance: testAccount.balance.toString()
      })
      .returning()
      .execute();
    const accountId = accountResult[0].id;

    // Create transfer transaction
    const input: CreateTransactionInput = {
      user_id: userId,
      account_id: accountId,
      amount: 300,
      transaction_type: 'transfer',
      category: 'other',
      description: 'Transfer to savings',
      transaction_date: new Date('2024-01-10T14:30:00Z')
    };

    const result = await createTransaction(input);

    // Verify transaction
    expect(result.transaction_type).toEqual('transfer');
    expect(result.amount).toEqual(300);

    // Verify account balance was updated (1000 - 300 = 700)
    const updatedAccount = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, accountId))
      .execute();

    expect(parseFloat(updatedAccount[0].balance)).toEqual(700);
  });

  it('should create transaction with default values when optional fields are not provided', async () => {
    // Create prerequisite user and account
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    const accountResult = await db.insert(accountsTable)
      .values({
        ...testAccount,
        user_id: userId,
        balance: testAccount.balance.toString()
      })
      .returning()
      .execute();
    const accountId = accountResult[0].id;

    // Create transaction with minimal required fields
    const input: CreateTransactionInput = {
      user_id: userId,
      account_id: accountId,
      amount: 100,
      transaction_type: 'expense',
      category: 'entertainment'
    };

    const result = await createTransaction(input);

    // Verify default values
    expect(result.description).toBeNull();
    expect(result.transaction_date).toBeInstanceOf(Date);
    expect(result.transaction_date.getTime()).toBeCloseTo(new Date().getTime(), -2); // Within 100ms
  });

  it('should throw error when user does not exist', async () => {
    const input: CreateTransactionInput = {
      user_id: 999, // Non-existent user
      account_id: 1,
      amount: 100,
      transaction_type: 'expense',
      category: 'food'
    };

    await expect(createTransaction(input)).rejects.toThrow(/user not found/i);
  });

  it('should throw error when account does not exist', async () => {
    // Create user only
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    const input: CreateTransactionInput = {
      user_id: userId,
      account_id: 999, // Non-existent account
      amount: 100,
      transaction_type: 'expense',
      category: 'food'
    };

    await expect(createTransaction(input)).rejects.toThrow(/account not found/i);
  });

  it('should throw error when account does not belong to user', async () => {
    // Create two users
    const user1Result = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const user1Id = user1Result[0].id;

    const user2Result = await db.insert(usersTable)
      .values({ email: 'user2@example.com', name: 'User 2' })
      .returning()
      .execute();
    const user2Id = user2Result[0].id;

    // Create account for user 1
    const accountResult = await db.insert(accountsTable)
      .values({
        ...testAccount,
        user_id: user1Id,
        balance: testAccount.balance.toString()
      })
      .returning()
      .execute();
    const accountId = accountResult[0].id;

    // Try to create transaction for user 2 using user 1's account
    const input: CreateTransactionInput = {
      user_id: user2Id,
      account_id: accountId,
      amount: 100,
      transaction_type: 'expense',
      category: 'food'
    };

    await expect(createTransaction(input)).rejects.toThrow(/account does not belong to the specified user/i);
  });

  it('should handle negative balance correctly', async () => {
    // Create user and account with low balance
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    const accountResult = await db.insert(accountsTable)
      .values({
        ...testAccount,
        user_id: userId,
        balance: '50', // Low balance
      })
      .returning()
      .execute();
    const accountId = accountResult[0].id;

    // Create expense transaction larger than balance
    const input: CreateTransactionInput = {
      user_id: userId,
      account_id: accountId,
      amount: 75,
      transaction_type: 'expense',
      category: 'bills'
    };

    const result = await createTransaction(input);

    // Verify transaction was created
    expect(result.amount).toEqual(75);

    // Verify account balance is negative (50 - 75 = -25)
    const updatedAccount = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, accountId))
      .execute();

    expect(parseFloat(updatedAccount[0].balance)).toEqual(-25);
  });

  it('should handle decimal amounts correctly', async () => {
    // Create prerequisite user and account
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    const accountResult = await db.insert(accountsTable)
      .values({
        ...testAccount,
        user_id: userId,
        balance: '1000.50'
      })
      .returning()
      .execute();
    const accountId = accountResult[0].id;

    // Create transaction with decimal amount
    const input: CreateTransactionInput = {
      user_id: userId,
      account_id: accountId,
      amount: 123.45,
      transaction_type: 'expense',
      category: 'shopping'
    };

    const result = await createTransaction(input);

    // Verify amount precision
    expect(result.amount).toEqual(123.45);

    // Verify account balance calculation (1000.50 - 123.45 = 877.05)
    const updatedAccount = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, accountId))
      .execute();

    expect(parseFloat(updatedAccount[0].balance)).toEqual(877.05);
  });
});