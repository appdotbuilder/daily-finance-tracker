import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { billSplitsTable, usersTable } from '../db/schema';
import { type CreateBillSplitInput } from '../schema';
import { createBillSplit } from '../handlers/create_bill_split';
import { eq } from 'drizzle-orm';

// Test users
const testUser = {
  email: 'test@example.com',
  name: 'Test User'
};

// Simple test input
const testInput: CreateBillSplitInput = {
  creator_user_id: 1, // Will be set dynamically after user creation
  title: 'Dinner at Restaurant',
  total_amount: 120.50,
  description: 'Group dinner with friends'
};

describe('createBillSplit', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let createdUser: any;

  beforeEach(async () => {
    // Create a test user for foreign key reference
    const users = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    createdUser = users[0];
    
    // Update test input with actual user ID
    testInput.creator_user_id = createdUser.id;
  });

  it('should create a bill split', async () => {
    const result = await createBillSplit(testInput);

    // Basic field validation
    expect(result.creator_user_id).toEqual(createdUser.id);
    expect(result.title).toEqual('Dinner at Restaurant');
    expect(result.total_amount).toEqual(120.50);
    expect(typeof result.total_amount).toEqual('number'); // Verify numeric conversion
    expect(result.description).toEqual('Group dinner with friends');
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save bill split to database', async () => {
    const result = await createBillSplit(testInput);

    // Query using proper drizzle syntax
    const billSplits = await db.select()
      .from(billSplitsTable)
      .where(eq(billSplitsTable.id, result.id))
      .execute();

    expect(billSplits).toHaveLength(1);
    expect(billSplits[0].creator_user_id).toEqual(createdUser.id);
    expect(billSplits[0].title).toEqual('Dinner at Restaurant');
    expect(parseFloat(billSplits[0].total_amount)).toEqual(120.50);
    expect(billSplits[0].description).toEqual('Group dinner with friends');
    expect(billSplits[0].created_at).toBeInstanceOf(Date);
    expect(billSplits[0].updated_at).toBeInstanceOf(Date);
  });

  it('should handle bill split without description', async () => {
    const inputWithoutDescription: CreateBillSplitInput = {
      creator_user_id: createdUser.id,
      title: 'Movie Tickets',
      total_amount: 45.00
    };

    const result = await createBillSplit(inputWithoutDescription);

    expect(result.title).toEqual('Movie Tickets');
    expect(result.total_amount).toEqual(45.00);
    expect(result.description).toBeNull();

    // Verify in database
    const billSplits = await db.select()
      .from(billSplitsTable)
      .where(eq(billSplitsTable.id, result.id))
      .execute();

    expect(billSplits[0].description).toBeNull();
  });

  it('should handle bill split with explicit null description', async () => {
    const inputWithNullDescription: CreateBillSplitInput = {
      creator_user_id: createdUser.id,
      title: 'Grocery Shopping',
      total_amount: 85.75,
      description: null
    };

    const result = await createBillSplit(inputWithNullDescription);

    expect(result.description).toBeNull();

    // Verify in database
    const billSplits = await db.select()
      .from(billSplitsTable)
      .where(eq(billSplitsTable.id, result.id))
      .execute();

    expect(billSplits[0].description).toBeNull();
  });

  it('should throw error when creator user does not exist', async () => {
    const inputWithInvalidUser: CreateBillSplitInput = {
      creator_user_id: 99999, // Non-existent user ID
      title: 'Invalid Bill Split',
      total_amount: 50.00,
      description: 'This should fail'
    };

    await expect(createBillSplit(inputWithInvalidUser))
      .rejects.toThrow(/User with id 99999 does not exist/i);
  });

  it('should handle decimal amounts correctly', async () => {
    const inputWithDecimal: CreateBillSplitInput = {
      creator_user_id: createdUser.id,
      title: 'Coffee Shop',
      total_amount: 23.45,
      description: 'Morning coffee run'
    };

    const result = await createBillSplit(inputWithDecimal);

    expect(result.total_amount).toEqual(23.45);
    expect(typeof result.total_amount).toEqual('number');

    // Verify proper storage and retrieval of decimal values
    const billSplits = await db.select()
      .from(billSplitsTable)
      .where(eq(billSplitsTable.id, result.id))
      .execute();

    expect(parseFloat(billSplits[0].total_amount)).toEqual(23.45);
  });

  it('should create multiple bill splits for same user', async () => {
    const firstInput: CreateBillSplitInput = {
      creator_user_id: createdUser.id,
      title: 'First Bill Split',
      total_amount: 100.00,
      description: 'First expense'
    };

    const secondInput: CreateBillSplitInput = {
      creator_user_id: createdUser.id,
      title: 'Second Bill Split',
      total_amount: 200.00,
      description: 'Second expense'
    };

    const firstResult = await createBillSplit(firstInput);
    const secondResult = await createBillSplit(secondInput);

    expect(firstResult.id).not.toEqual(secondResult.id);
    expect(firstResult.title).toEqual('First Bill Split');
    expect(secondResult.title).toEqual('Second Bill Split');

    // Verify both records exist in database
    const allBillSplits = await db.select()
      .from(billSplitsTable)
      .where(eq(billSplitsTable.creator_user_id, createdUser.id))
      .execute();

    expect(allBillSplits).toHaveLength(2);
  });
});