import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, billSplitsTable, billSplitParticipantsTable } from '../db/schema';
import { type UpdateBillSplitParticipantInput } from '../schema';
import { updateBillSplitParticipant } from '../handlers/update_bill_split_participant';
import { eq } from 'drizzle-orm';

describe('updateBillSplitParticipant', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUserId: number;
  let testBillSplitId: number;
  let testParticipantId: number;

  beforeEach(async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'testuser@example.com',
        name: 'Test User'
      })
      .returning()
      .execute();
    testUserId = userResult[0].id;

    // Create test bill split
    const billSplitResult = await db.insert(billSplitsTable)
      .values({
        creator_user_id: testUserId,
        title: 'Test Bill Split',
        total_amount: '100.00',
        description: 'Test bill split'
      })
      .returning()
      .execute();
    testBillSplitId = billSplitResult[0].id;

    // Create test participant
    const participantResult = await db.insert(billSplitParticipantsTable)
      .values({
        bill_split_id: testBillSplitId,
        user_id: testUserId,
        amount_owed: '50.00',
        status: 'pending'
      })
      .returning()
      .execute();
    testParticipantId = participantResult[0].id;
  });

  it('should update participant amount_owed', async () => {
    const input: UpdateBillSplitParticipantInput = {
      id: testParticipantId,
      amount_owed: 75.50
    };

    const result = await updateBillSplitParticipant(input);

    // Verify return value
    expect(result.id).toEqual(testParticipantId);
    expect(result.amount_owed).toEqual(75.50);
    expect(typeof result.amount_owed).toBe('number');
    expect(result.status).toEqual('pending'); // Should remain unchanged
    expect(result.updated_at).toBeInstanceOf(Date);

    // Verify database was updated
    const participants = await db.select()
      .from(billSplitParticipantsTable)
      .where(eq(billSplitParticipantsTable.id, testParticipantId))
      .execute();

    expect(participants).toHaveLength(1);
    expect(parseFloat(participants[0].amount_owed)).toEqual(75.50);
    expect(participants[0].status).toEqual('pending');
  });

  it('should update participant status', async () => {
    const input: UpdateBillSplitParticipantInput = {
      id: testParticipantId,
      status: 'accepted'
    };

    const result = await updateBillSplitParticipant(input);

    // Verify return value
    expect(result.id).toEqual(testParticipantId);
    expect(result.status).toEqual('accepted');
    expect(result.amount_owed).toEqual(50.00); // Should remain unchanged
    expect(result.updated_at).toBeInstanceOf(Date);

    // Verify database was updated
    const participants = await db.select()
      .from(billSplitParticipantsTable)
      .where(eq(billSplitParticipantsTable.id, testParticipantId))
      .execute();

    expect(participants).toHaveLength(1);
    expect(participants[0].status).toEqual('accepted');
    expect(parseFloat(participants[0].amount_owed)).toEqual(50.00);
  });

  it('should update both amount_owed and status', async () => {
    const input: UpdateBillSplitParticipantInput = {
      id: testParticipantId,
      amount_owed: 25.75,
      status: 'paid'
    };

    const result = await updateBillSplitParticipant(input);

    // Verify return value
    expect(result.id).toEqual(testParticipantId);
    expect(result.amount_owed).toEqual(25.75);
    expect(typeof result.amount_owed).toBe('number');
    expect(result.status).toEqual('paid');
    expect(result.updated_at).toBeInstanceOf(Date);

    // Verify database was updated
    const participants = await db.select()
      .from(billSplitParticipantsTable)
      .where(eq(billSplitParticipantsTable.id, testParticipantId))
      .execute();

    expect(participants).toHaveLength(1);
    expect(parseFloat(participants[0].amount_owed)).toEqual(25.75);
    expect(participants[0].status).toEqual('paid');
  });

  it('should handle status change from pending to rejected', async () => {
    const input: UpdateBillSplitParticipantInput = {
      id: testParticipantId,
      status: 'rejected'
    };

    const result = await updateBillSplitParticipant(input);

    expect(result.status).toEqual('rejected');

    // Verify database was updated
    const participants = await db.select()
      .from(billSplitParticipantsTable)
      .where(eq(billSplitParticipantsTable.id, testParticipantId))
      .execute();

    expect(participants[0].status).toEqual('rejected');
  });

  it('should handle decimal amount_owed correctly', async () => {
    const input: UpdateBillSplitParticipantInput = {
      id: testParticipantId,
      amount_owed: 33.33
    };

    const result = await updateBillSplitParticipant(input);

    expect(result.amount_owed).toEqual(33.33);
    expect(typeof result.amount_owed).toBe('number');

    // Verify precision is maintained in database
    const participants = await db.select()
      .from(billSplitParticipantsTable)
      .where(eq(billSplitParticipantsTable.id, testParticipantId))
      .execute();

    expect(parseFloat(participants[0].amount_owed)).toEqual(33.33);
  });

  it('should throw error when participant not found', async () => {
    const input: UpdateBillSplitParticipantInput = {
      id: 99999, // Non-existent participant
      status: 'accepted'
    };

    await expect(updateBillSplitParticipant(input)).rejects.toThrow(/not found/i);
  });

  it('should update timestamp', async () => {
    const beforeUpdate = new Date();
    
    const input: UpdateBillSplitParticipantInput = {
      id: testParticipantId,
      status: 'accepted'
    };

    const result = await updateBillSplitParticipant(input);

    expect(result.updated_at.getTime()).toBeGreaterThanOrEqual(beforeUpdate.getTime());
  });

  it('should preserve other fields when updating', async () => {
    const input: UpdateBillSplitParticipantInput = {
      id: testParticipantId,
      amount_owed: 40.00
    };

    const result = await updateBillSplitParticipant(input);

    // Verify all original fields are preserved
    expect(result.bill_split_id).toEqual(testBillSplitId);
    expect(result.user_id).toEqual(testUserId);
    expect(result.status).toEqual('pending'); // Original status preserved
    expect(result.created_at).toBeInstanceOf(Date);
  });
});