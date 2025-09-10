import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { accountsTable, usersTable } from '../db/schema';
import { type CreateAccountInput } from '../schema';
import { createAccount } from '../handlers/create_account';
import { eq } from 'drizzle-orm';

// Test user data
const testUser = {
  email: 'test@example.com',
  name: 'Test User'
};

// Test input with all fields specified
const testInput: CreateAccountInput = {
  user_id: 1,
  name: 'Test Savings Account',
  account_type: 'savings',
  balance: 1000.50,
  currency: 'USD',
  is_active: true
};

describe('createAccount', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create an account successfully', async () => {
    // First create a user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const createdUser = userResult[0];
    const input = { ...testInput, user_id: createdUser.id };

    const result = await createAccount(input);

    // Validate returned account data
    expect(result.id).toBeDefined();
    expect(result.user_id).toEqual(createdUser.id);
    expect(result.name).toEqual('Test Savings Account');
    expect(result.account_type).toEqual('savings');
    expect(result.balance).toEqual(1000.50);
    expect(typeof result.balance).toBe('number');
    expect(result.currency).toEqual('USD');
    expect(result.is_active).toEqual(true);
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save account to database correctly', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const createdUser = userResult[0];
    const input = { ...testInput, user_id: createdUser.id };

    const result = await createAccount(input);

    // Verify account was saved to database
    const accounts = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, result.id))
      .execute();

    expect(accounts).toHaveLength(1);
    const savedAccount = accounts[0];
    expect(savedAccount.user_id).toEqual(createdUser.id);
    expect(savedAccount.name).toEqual('Test Savings Account');
    expect(savedAccount.account_type).toEqual('savings');
    expect(parseFloat(savedAccount.balance)).toEqual(1000.50);
    expect(savedAccount.currency).toEqual('USD');
    expect(savedAccount.is_active).toEqual(true);
    expect(savedAccount.created_at).toBeInstanceOf(Date);
  });

  it('should use Zod default values when not provided', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const createdUser = userResult[0];

    // Input with explicit default values (as Zod would have already applied them)
    const minimalInput: CreateAccountInput = {
      user_id: createdUser.id,
      name: 'Minimal Account',
      account_type: 'checking',
      balance: 0, // Zod default
      currency: 'USD', // Zod default
      is_active: true // Zod default
    };

    const result = await createAccount(minimalInput);

    expect(result.balance).toEqual(0); // Default from Zod
    expect(result.currency).toEqual('USD'); // Default from Zod
    expect(result.is_active).toEqual(true); // Default from Zod
  });

  it('should create multiple account types correctly', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const createdUser = userResult[0];

    const checkingInput: CreateAccountInput = {
      user_id: createdUser.id,
      name: 'Checking Account',
      account_type: 'checking',
      balance: 500.75,
      currency: 'EUR',
      is_active: true
    };

    const creditInput: CreateAccountInput = {
      user_id: createdUser.id,
      name: 'Credit Card',
      account_type: 'credit_card',
      balance: -200.25,
      currency: 'GBP',
      is_active: false
    };

    const checkingResult = await createAccount(checkingInput);
    const creditResult = await createAccount(creditInput);

    // Verify checking account
    expect(checkingResult.account_type).toEqual('checking');
    expect(checkingResult.balance).toEqual(500.75);
    expect(checkingResult.currency).toEqual('EUR');
    expect(checkingResult.is_active).toEqual(true);

    // Verify credit card account
    expect(creditResult.account_type).toEqual('credit_card');
    expect(creditResult.balance).toEqual(-200.25);
    expect(creditResult.currency).toEqual('GBP');
    expect(creditResult.is_active).toEqual(false);
  });

  it('should handle decimal precision correctly', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const createdUser = userResult[0];

    const precisionInput: CreateAccountInput = {
      user_id: createdUser.id,
      name: 'Precision Test Account',
      account_type: 'investment',
      balance: 1234.99,
      currency: 'USD',
      is_active: true
    };

    const result = await createAccount(precisionInput);

    expect(result.balance).toEqual(1234.99);
    expect(typeof result.balance).toBe('number');

    // Verify in database
    const accounts = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, result.id))
      .execute();

    expect(parseFloat(accounts[0].balance)).toEqual(1234.99);
  });

  it('should throw error when user does not exist', async () => {
    const invalidInput: CreateAccountInput = {
      user_id: 999, // Non-existent user
      name: 'Invalid Account',
      account_type: 'savings',
      balance: 100,
      currency: 'USD',
      is_active: true
    };

    await expect(createAccount(invalidInput)).rejects.toThrow(/User with id 999 not found/i);
  });

  it('should handle zero balance correctly', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const createdUser = userResult[0];

    const zeroBalanceInput: CreateAccountInput = {
      user_id: createdUser.id,
      name: 'Zero Balance Account',
      account_type: 'cash',
      balance: 0,
      currency: 'USD',
      is_active: true
    };

    const result = await createAccount(zeroBalanceInput);

    expect(result.balance).toEqual(0);
    expect(typeof result.balance).toBe('number');
  });
});