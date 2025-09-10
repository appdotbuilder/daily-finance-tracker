import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, accountsTable } from '../db/schema';
import { type CreateAccountInput } from '../schema';
import { getAccounts } from '../handlers/get_accounts';
import { eq } from 'drizzle-orm';

// Test data
const testUser = {
  email: 'test@example.com',
  name: 'Test User'
};

const testAccountInputs: CreateAccountInput[] = [
  {
    user_id: 1,
    name: 'Checking Account',
    account_type: 'checking',
    balance: 1000.50,
    currency: 'USD',
    is_active: true
  },
  {
    user_id: 1,
    name: 'Savings Account',
    account_type: 'savings',
    balance: 5000.00,
    currency: 'USD',
    is_active: true
  },
  {
    user_id: 1,
    name: 'Credit Card',
    account_type: 'credit_card',
    balance: -250.75,
    currency: 'USD',
    is_active: false
  }
];

describe('getAccounts', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return all accounts for a user', async () => {
    // Create test user
    const [user] = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    // Create test accounts
    await db.insert(accountsTable)
      .values(testAccountInputs.map(account => ({
        ...account,
        user_id: user.id,
        balance: account.balance.toString()
      })))
      .execute();

    const result = await getAccounts(user.id);

    // Should return all 3 accounts
    expect(result).toHaveLength(3);

    // Verify account data
    const checkingAccount = result.find(acc => acc.name === 'Checking Account');
    expect(checkingAccount).toBeDefined();
    expect(checkingAccount!.account_type).toEqual('checking');
    expect(checkingAccount!.balance).toEqual(1000.50);
    expect(typeof checkingAccount!.balance).toEqual('number');
    expect(checkingAccount!.currency).toEqual('USD');
    expect(checkingAccount!.is_active).toBe(true);
    expect(checkingAccount!.user_id).toEqual(user.id);
    expect(checkingAccount!.id).toBeDefined();
    expect(checkingAccount!.created_at).toBeInstanceOf(Date);
    expect(checkingAccount!.updated_at).toBeInstanceOf(Date);

    const savingsAccount = result.find(acc => acc.name === 'Savings Account');
    expect(savingsAccount).toBeDefined();
    expect(savingsAccount!.account_type).toEqual('savings');
    expect(savingsAccount!.balance).toEqual(5000.00);
    expect(typeof savingsAccount!.balance).toEqual('number');

    const creditCard = result.find(acc => acc.name === 'Credit Card');
    expect(creditCard).toBeDefined();
    expect(creditCard!.account_type).toEqual('credit_card');
    expect(creditCard!.balance).toEqual(-250.75);
    expect(typeof creditCard!.balance).toEqual('number');
    expect(creditCard!.is_active).toBe(false);
  });

  it('should return empty array for user with no accounts', async () => {
    // Create test user without any accounts
    const [user] = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const result = await getAccounts(user.id);

    expect(result).toHaveLength(0);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should return empty array for non-existent user', async () => {
    // Don't create any user, just try to get accounts for a non-existent ID
    const result = await getAccounts(999);

    expect(result).toHaveLength(0);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should only return accounts for the specified user', async () => {
    // Create two test users
    const [user1] = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const [user2] = await db.insert(usersTable)
      .values({
        email: 'user2@example.com',
        name: 'User Two'
      })
      .returning()
      .execute();

    // Create accounts for both users
    await db.insert(accountsTable)
      .values([
        {
          user_id: user1.id,
          name: 'User 1 Checking',
          account_type: 'checking',
          balance: '1000.00',
          currency: 'USD',
          is_active: true
        },
        {
          user_id: user1.id,
          name: 'User 1 Savings',
          account_type: 'savings',
          balance: '2000.00',
          currency: 'USD',
          is_active: true
        },
        {
          user_id: user2.id,
          name: 'User 2 Checking',
          account_type: 'checking',
          balance: '500.00',
          currency: 'USD',
          is_active: true
        }
      ])
      .execute();

    // Get accounts for user 1
    const user1Accounts = await getAccounts(user1.id);
    expect(user1Accounts).toHaveLength(2);
    user1Accounts.forEach(account => {
      expect(account.user_id).toEqual(user1.id);
    });

    // Get accounts for user 2
    const user2Accounts = await getAccounts(user2.id);
    expect(user2Accounts).toHaveLength(1);
    expect(user2Accounts[0].user_id).toEqual(user2.id);
    expect(user2Accounts[0].name).toEqual('User 2 Checking');
  });

  it('should handle accounts with various balance values correctly', async () => {
    // Create test user
    const [user] = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    // Create accounts with various balance types
    await db.insert(accountsTable)
      .values([
        {
          user_id: user.id,
          name: 'Zero Balance',
          account_type: 'checking',
          balance: '0.00',
          currency: 'USD',
          is_active: true
        },
        {
          user_id: user.id,
          name: 'Negative Balance',
          account_type: 'credit_card',
          balance: '-1234.56',
          currency: 'USD',
          is_active: true
        },
        {
          user_id: user.id,
          name: 'Large Balance',
          account_type: 'investment',
          balance: '999999.99',
          currency: 'USD',
          is_active: true
        }
      ])
      .execute();

    const result = await getAccounts(user.id);

    expect(result).toHaveLength(3);

    const zeroBalance = result.find(acc => acc.name === 'Zero Balance');
    expect(zeroBalance!.balance).toEqual(0);
    expect(typeof zeroBalance!.balance).toEqual('number');

    const negativeBalance = result.find(acc => acc.name === 'Negative Balance');
    expect(negativeBalance!.balance).toEqual(-1234.56);
    expect(typeof negativeBalance!.balance).toEqual('number');

    const largeBalance = result.find(acc => acc.name === 'Large Balance');
    expect(largeBalance!.balance).toEqual(999999.99);
    expect(typeof largeBalance!.balance).toEqual('number');
  });

  it('should preserve account data integrity from database', async () => {
    // Create test user
    const [user] = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    // Create test account
    const [createdAccount] = await db.insert(accountsTable)
      .values({
        user_id: user.id,
        name: 'Test Account',
        account_type: 'savings',
        balance: '12345.67',
        currency: 'EUR',
        is_active: false
      })
      .returning()
      .execute();

    const result = await getAccounts(user.id);

    expect(result).toHaveLength(1);
    const account = result[0];

    // Verify all fields match what was stored
    expect(account.id).toEqual(createdAccount.id);
    expect(account.user_id).toEqual(createdAccount.user_id);
    expect(account.name).toEqual(createdAccount.name);
    expect(account.account_type).toEqual(createdAccount.account_type);
    expect(account.balance).toEqual(12345.67); // Converted from string
    expect(account.currency).toEqual(createdAccount.currency);
    expect(account.is_active).toEqual(createdAccount.is_active);
    expect(account.created_at).toEqual(createdAccount.created_at);
    expect(account.updated_at).toEqual(createdAccount.updated_at);
  });
});