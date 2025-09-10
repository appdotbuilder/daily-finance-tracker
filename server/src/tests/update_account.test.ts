import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { accountsTable, usersTable } from '../db/schema';
import { type UpdateAccountInput, type CreateAccountInput } from '../schema';
import { updateAccount } from '../handlers/update_account';
import { eq } from 'drizzle-orm';

describe('updateAccount', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUserId: number;
  let testAccountId: number;

  beforeEach(async () => {
    // Create test user
    const user = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        name: 'Test User'
      })
      .returning()
      .execute();
    
    testUserId = user[0].id;

    // Create test account
    const account = await db.insert(accountsTable)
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

    testAccountId = account[0].id;
  });

  it('should update account name only', async () => {
    const input: UpdateAccountInput = {
      id: testAccountId,
      name: 'Updated Account Name'
    };

    const result = await updateAccount(input);

    expect(result.id).toEqual(testAccountId);
    expect(result.name).toEqual('Updated Account Name');
    expect(result.balance).toEqual(1000.00); // Should remain unchanged
    expect(result.currency).toEqual('USD'); // Should remain unchanged
    expect(result.is_active).toEqual(true); // Should remain unchanged
    expect(result.updated_at).toBeInstanceOf(Date);

    // Verify in database
    const dbAccount = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, testAccountId))
      .execute();

    expect(dbAccount[0].name).toEqual('Updated Account Name');
    expect(parseFloat(dbAccount[0].balance)).toEqual(1000.00);
  });

  it('should update account balance only', async () => {
    const input: UpdateAccountInput = {
      id: testAccountId,
      balance: 2500.50
    };

    const result = await updateAccount(input);

    expect(result.id).toEqual(testAccountId);
    expect(result.name).toEqual('Test Account'); // Should remain unchanged
    expect(result.balance).toEqual(2500.50);
    expect(typeof result.balance).toEqual('number'); // Ensure proper type conversion
    expect(result.currency).toEqual('USD'); // Should remain unchanged
    expect(result.is_active).toEqual(true); // Should remain unchanged

    // Verify in database
    const dbAccount = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, testAccountId))
      .execute();

    expect(parseFloat(dbAccount[0].balance)).toEqual(2500.50);
  });

  it('should update currency only', async () => {
    const input: UpdateAccountInput = {
      id: testAccountId,
      currency: 'EUR'
    };

    const result = await updateAccount(input);

    expect(result.id).toEqual(testAccountId);
    expect(result.currency).toEqual('EUR');
    expect(result.name).toEqual('Test Account'); // Should remain unchanged
    expect(result.balance).toEqual(1000.00); // Should remain unchanged
    expect(result.is_active).toEqual(true); // Should remain unchanged
  });

  it('should update is_active status only', async () => {
    const input: UpdateAccountInput = {
      id: testAccountId,
      is_active: false
    };

    const result = await updateAccount(input);

    expect(result.id).toEqual(testAccountId);
    expect(result.is_active).toEqual(false);
    expect(result.name).toEqual('Test Account'); // Should remain unchanged
    expect(result.balance).toEqual(1000.00); // Should remain unchanged
    expect(result.currency).toEqual('USD'); // Should remain unchanged
  });

  it('should update multiple fields at once', async () => {
    const input: UpdateAccountInput = {
      id: testAccountId,
      name: 'Multi-Update Account',
      balance: 750.25,
      currency: 'GBP',
      is_active: false
    };

    const result = await updateAccount(input);

    expect(result.id).toEqual(testAccountId);
    expect(result.name).toEqual('Multi-Update Account');
    expect(result.balance).toEqual(750.25);
    expect(result.currency).toEqual('GBP');
    expect(result.is_active).toEqual(false);
    expect(result.updated_at).toBeInstanceOf(Date);

    // Verify all changes are saved to database
    const dbAccount = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, testAccountId))
      .execute();

    expect(dbAccount[0].name).toEqual('Multi-Update Account');
    expect(parseFloat(dbAccount[0].balance)).toEqual(750.25);
    expect(dbAccount[0].currency).toEqual('GBP');
    expect(dbAccount[0].is_active).toEqual(false);
  });

  it('should handle zero balance correctly', async () => {
    const input: UpdateAccountInput = {
      id: testAccountId,
      balance: 0
    };

    const result = await updateAccount(input);

    expect(result.balance).toEqual(0);
    expect(typeof result.balance).toEqual('number');

    // Verify in database
    const dbAccount = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, testAccountId))
      .execute();

    expect(parseFloat(dbAccount[0].balance)).toEqual(0);
  });

  it('should handle negative balance correctly', async () => {
    const input: UpdateAccountInput = {
      id: testAccountId,
      balance: -500.75
    };

    const result = await updateAccount(input);

    expect(result.balance).toEqual(-500.75);
    expect(typeof result.balance).toEqual('number');

    // Verify in database
    const dbAccount = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, testAccountId))
      .execute();

    expect(parseFloat(dbAccount[0].balance)).toEqual(-500.75);
  });

  it('should update updated_at timestamp', async () => {
    const originalAccount = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, testAccountId))
      .execute();

    const originalUpdatedAt = originalAccount[0].updated_at;

    // Wait a small amount to ensure timestamp difference
    await new Promise(resolve => setTimeout(resolve, 10));

    const input: UpdateAccountInput = {
      id: testAccountId,
      name: 'Updated Name'
    };

    const result = await updateAccount(input);

    expect(result.updated_at.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
  });

  it('should throw error when account does not exist', async () => {
    const input: UpdateAccountInput = {
      id: 99999, // Non-existent account ID
      name: 'Non-existent Account'
    };

    await expect(updateAccount(input)).rejects.toThrow(/Account with id 99999 not found/i);
  });

  it('should preserve user_id and other non-updatable fields', async () => {
    const input: UpdateAccountInput = {
      id: testAccountId,
      name: 'Name Update'
    };

    const result = await updateAccount(input);

    expect(result.user_id).toEqual(testUserId);
    expect(result.account_type).toEqual('checking'); // Should not change
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);

    // Verify user_id and account_type are preserved in database
    const dbAccount = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, testAccountId))
      .execute();

    expect(dbAccount[0].user_id).toEqual(testUserId);
    expect(dbAccount[0].account_type).toEqual('checking');
  });
});