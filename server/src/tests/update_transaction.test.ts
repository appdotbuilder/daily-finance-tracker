import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, accountsTable, transactionsTable } from '../db/schema';
import { type UpdateTransactionInput } from '../schema';
import { updateTransaction } from '../handlers/update_transaction';
import { eq } from 'drizzle-orm';

describe('updateTransaction', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUserId: number;
  let testAccountId: number;
  let testTransactionId: number;

  beforeEach(async () => {
    // Create test user
    const users = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        name: 'Test User'
      })
      .returning()
      .execute();
    testUserId = users[0].id;

    // Create test account with initial balance
    const accounts = await db.insert(accountsTable)
      .values({
        user_id: testUserId,
        name: 'Test Account',
        account_type: 'checking',
        balance: '1000.00',
        currency: 'USD',
        is_active: true
      })
      .returning()
      .execute();
    testAccountId = accounts[0].id;

    // Create test transaction (expense of $100)
    const transactions = await db.insert(transactionsTable)
      .values({
        user_id: testUserId,
        account_id: testAccountId,
        amount: '100.00',
        transaction_type: 'expense',
        category: 'food',
        description: 'Test expense',
        transaction_date: new Date('2024-01-01')
      })
      .returning()
      .execute();
    testTransactionId = transactions[0].id;

    // Update account balance to reflect the transaction (1000 - 100 = 900)
    await db.update(accountsTable)
      .set({ balance: '900.00' })
      .where(eq(accountsTable.id, testAccountId))
      .execute();
  });

  it('should update basic transaction fields without amount change', async () => {
    const input: UpdateTransactionInput = {
      id: testTransactionId,
      category: 'transport',
      description: 'Updated description'
    };

    const result = await updateTransaction(input);

    expect(result.id).toBe(testTransactionId);
    expect(result.category).toBe('transport');
    expect(result.description).toBe('Updated description');
    expect(result.amount).toBe(100); // Amount unchanged
    expect(result.transaction_type).toBe('expense'); // Type unchanged
    expect(result.updated_at).toBeInstanceOf(Date);

    // Verify account balance remains unchanged (900)
    const accounts = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, testAccountId))
      .execute();
    expect(parseFloat(accounts[0].balance)).toBe(900);
  });

  it('should update transaction amount and adjust account balance', async () => {
    const input: UpdateTransactionInput = {
      id: testTransactionId,
      amount: 150 // Increase expense from 100 to 150
    };

    const result = await updateTransaction(input);

    expect(result.amount).toBe(150);
    expect(result.transaction_type).toBe('expense');

    // Account balance should decrease by 50 (from 900 to 850)
    // Old effect: -100, New effect: -150, Adjustment: -50
    const accounts = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, testAccountId))
      .execute();
    expect(parseFloat(accounts[0].balance)).toBe(850);
  });

  it('should update transaction type and adjust account balance', async () => {
    const input: UpdateTransactionInput = {
      id: testTransactionId,
      transaction_type: 'income' as const // Change from expense to income
    };

    const result = await updateTransaction(input);

    expect(result.transaction_type).toBe('income');
    expect(result.amount).toBe(100); // Amount unchanged

    // Account balance should increase by 200 (from 900 to 1100)
    // Old effect: -100, New effect: +100, Adjustment: +200
    const accounts = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, testAccountId))
      .execute();
    expect(parseFloat(accounts[0].balance)).toBe(1100);
  });

  it('should update both amount and type with correct balance adjustment', async () => {
    const input: UpdateTransactionInput = {
      id: testTransactionId,
      amount: 200,
      transaction_type: 'income' as const
    };

    const result = await updateTransaction(input);

    expect(result.amount).toBe(200);
    expect(result.transaction_type).toBe('income');

    // Account balance should increase by 300 (from 900 to 1200)
    // Old effect: -100, New effect: +200, Adjustment: +300
    const accounts = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, testAccountId))
      .execute();
    expect(parseFloat(accounts[0].balance)).toBe(1200);
  });

  it('should update transaction date', async () => {
    const newDate = new Date('2024-02-15');
    const input: UpdateTransactionInput = {
      id: testTransactionId,
      transaction_date: newDate
    };

    const result = await updateTransaction(input);

    expect(result.transaction_date).toEqual(newDate);
    expect(result.amount).toBe(100); // Other fields unchanged

    // Account balance should remain unchanged
    const accounts = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, testAccountId))
      .execute();
    expect(parseFloat(accounts[0].balance)).toBe(900);
  });

  it('should handle null description update', async () => {
    const input: UpdateTransactionInput = {
      id: testTransactionId,
      description: null
    };

    const result = await updateTransaction(input);

    expect(result.description).toBeNull();
  });

  it('should update multiple fields simultaneously', async () => {
    const newDate = new Date('2024-03-20');
    const input: UpdateTransactionInput = {
      id: testTransactionId,
      amount: 75,
      category: 'entertainment',
      description: 'Movie tickets',
      transaction_date: newDate
    };

    const result = await updateTransaction(input);

    expect(result.amount).toBe(75);
    expect(result.category).toBe('entertainment');
    expect(result.description).toBe('Movie tickets');
    expect(result.transaction_date).toEqual(newDate);

    // Account balance should increase by 25 (from 900 to 925)
    // Old effect: -100, New effect: -75, Adjustment: +25
    const accounts = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, testAccountId))
      .execute();
    expect(parseFloat(accounts[0].balance)).toBe(925);
  });

  it('should verify transaction is saved to database', async () => {
    const input: UpdateTransactionInput = {
      id: testTransactionId,
      category: 'shopping',
      amount: 250
    };

    await updateTransaction(input);

    const transactions = await db.select()
      .from(transactionsTable)
      .where(eq(transactionsTable.id, testTransactionId))
      .execute();

    expect(transactions).toHaveLength(1);
    expect(transactions[0].category).toBe('shopping');
    expect(parseFloat(transactions[0].amount)).toBe(250);
    expect(transactions[0].updated_at).toBeInstanceOf(Date);
  });

  it('should throw error for non-existent transaction', async () => {
    const input: UpdateTransactionInput = {
      id: 99999,
      amount: 100
    };

    await expect(updateTransaction(input)).rejects.toThrow(/Transaction with id 99999 not found/i);
  });

  it('should handle income transaction updates correctly', async () => {
    // Create an income transaction first
    const incomeTransactions = await db.insert(transactionsTable)
      .values({
        user_id: testUserId,
        account_id: testAccountId,
        amount: '500.00',
        transaction_type: 'income',
        category: 'salary',
        description: 'Monthly salary'
      })
      .returning()
      .execute();

    // Update account to reflect income (900 + 500 = 1400)
    await db.update(accountsTable)
      .set({ balance: '1400.00' })
      .where(eq(accountsTable.id, testAccountId))
      .execute();

    const input: UpdateTransactionInput = {
      id: incomeTransactions[0].id,
      amount: 600 // Increase income from 500 to 600
    };

    const result = await updateTransaction(input);

    expect(result.amount).toBe(600);
    expect(result.transaction_type).toBe('income');

    // Account balance should increase by 100 (from 1400 to 1500)
    // Old effect: +500, New effect: +600, Adjustment: +100
    const accounts = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, testAccountId))
      .execute();
    expect(parseFloat(accounts[0].balance)).toBe(1500);
  });
});