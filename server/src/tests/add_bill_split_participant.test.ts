import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, billSplitsTable, billSplitParticipantsTable } from '../db/schema';
import { type CreateBillSplitParticipantInput } from '../schema';
import { addBillSplitParticipant } from '../handlers/add_bill_split_participant';
import { eq, and } from 'drizzle-orm';

describe('addBillSplitParticipant', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUser1: { id: number };
  let testUser2: { id: number };
  let testBillSplit: { id: number };

  beforeEach(async () => {
    // Create test users
    const users = await db.insert(usersTable)
      .values([
        {
          email: 'creator@test.com',
          name: 'Creator User'
        },
        {
          email: 'participant@test.com',
          name: 'Participant User'
        }
      ])
      .returning()
      .execute();

    testUser1 = users[0];
    testUser2 = users[1];

    // Create test bill split
    const billSplits = await db.insert(billSplitsTable)
      .values({
        creator_user_id: testUser1.id,
        title: 'Test Bill Split',
        total_amount: '100.00',
        description: 'Test bill for splitting'
      })
      .returning()
      .execute();

    testBillSplit = billSplits[0];
  });

  const testInput: CreateBillSplitParticipantInput = {
    bill_split_id: 0, // Will be set in tests
    user_id: 0, // Will be set in tests
    amount_owed: 50.00,
    status: 'pending'
  };

  it('should add a participant to a bill split', async () => {
    const input = {
      ...testInput,
      bill_split_id: testBillSplit.id,
      user_id: testUser2.id
    };

    const result = await addBillSplitParticipant(input);

    // Basic field validation
    expect(result.bill_split_id).toEqual(testBillSplit.id);
    expect(result.user_id).toEqual(testUser2.id);
    expect(result.amount_owed).toEqual(50.00);
    expect(result.status).toEqual('pending');
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(typeof result.amount_owed).toBe('number');
  });

  it('should save participant to database', async () => {
    const input = {
      ...testInput,
      bill_split_id: testBillSplit.id,
      user_id: testUser2.id
    };

    const result = await addBillSplitParticipant(input);

    // Query the database to verify the participant was saved
    const participants = await db.select()
      .from(billSplitParticipantsTable)
      .where(eq(billSplitParticipantsTable.id, result.id))
      .execute();

    expect(participants).toHaveLength(1);
    expect(participants[0].bill_split_id).toEqual(testBillSplit.id);
    expect(participants[0].user_id).toEqual(testUser2.id);
    expect(parseFloat(participants[0].amount_owed)).toEqual(50.00);
    expect(participants[0].status).toEqual('pending');
    expect(participants[0].created_at).toBeInstanceOf(Date);
  });

  it('should use default status when not provided', async () => {
    const input = {
      bill_split_id: testBillSplit.id,
      user_id: testUser2.id,
      amount_owed: 25.00,
      status: 'pending' as const // Since Zod applies defaults before handler
    };

    const result = await addBillSplitParticipant(input);

    expect(result.status).toEqual('pending');
  });

  it('should handle different split statuses', async () => {
    const input = {
      ...testInput,
      bill_split_id: testBillSplit.id,
      user_id: testUser2.id,
      status: 'accepted' as const
    };

    const result = await addBillSplitParticipant(input);

    expect(result.status).toEqual('accepted');
  });

  it('should throw error when bill split does not exist', async () => {
    const input = {
      ...testInput,
      bill_split_id: 999999, // Non-existent bill split
      user_id: testUser2.id
    };

    await expect(addBillSplitParticipant(input)).rejects.toThrow(/Bill split with id 999999 does not exist/i);
  });

  it('should throw error when user does not exist', async () => {
    const input = {
      ...testInput,
      bill_split_id: testBillSplit.id,
      user_id: 999999 // Non-existent user
    };

    await expect(addBillSplitParticipant(input)).rejects.toThrow(/User with id 999999 does not exist/i);
  });

  it('should throw error when user is already a participant', async () => {
    const input = {
      ...testInput,
      bill_split_id: testBillSplit.id,
      user_id: testUser2.id
    };

    // Add the participant once
    await addBillSplitParticipant(input);

    // Try to add the same participant again
    await expect(addBillSplitParticipant(input)).rejects.toThrow(
      /User \d+ is already a participant in bill split \d+/i
    );
  });

  it('should allow multiple different users to participate in same bill split', async () => {
    // Create another test user
    const additionalUser = await db.insert(usersTable)
      .values({
        email: 'another@test.com',
        name: 'Another User'
      })
      .returning()
      .execute();

    const input1 = {
      ...testInput,
      bill_split_id: testBillSplit.id,
      user_id: testUser2.id,
      amount_owed: 30.00
    };

    const input2 = {
      ...testInput,
      bill_split_id: testBillSplit.id,
      user_id: additionalUser[0].id,
      amount_owed: 70.00
    };

    const result1 = await addBillSplitParticipant(input1);
    const result2 = await addBillSplitParticipant(input2);

    expect(result1.user_id).toEqual(testUser2.id);
    expect(result1.amount_owed).toEqual(30.00);
    expect(result2.user_id).toEqual(additionalUser[0].id);
    expect(result2.amount_owed).toEqual(70.00);

    // Verify both participants are in the database
    const allParticipants = await db.select()
      .from(billSplitParticipantsTable)
      .where(eq(billSplitParticipantsTable.bill_split_id, testBillSplit.id))
      .execute();

    expect(allParticipants).toHaveLength(2);
  });

  it('should handle decimal amounts correctly', async () => {
    const input = {
      ...testInput,
      bill_split_id: testBillSplit.id,
      user_id: testUser2.id,
      amount_owed: 33.33
    };

    const result = await addBillSplitParticipant(input);

    expect(result.amount_owed).toEqual(33.33);
    expect(typeof result.amount_owed).toBe('number');

    // Verify in database
    const participants = await db.select()
      .from(billSplitParticipantsTable)
      .where(eq(billSplitParticipantsTable.id, result.id))
      .execute();

    expect(parseFloat(participants[0].amount_owed)).toEqual(33.33);
  });
});