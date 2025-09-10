import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, billSplitsTable, billSplitParticipantsTable } from '../db/schema';
import { getBillSplits } from '../handlers/get_bill_splits';

describe('getBillSplits', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when user has no bill splits', async () => {
    // Create a user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        name: 'Test User'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    const result = await getBillSplits(userId);

    expect(result).toEqual([]);
  });

  it('should return bill splits created by the user', async () => {
    // Create test users
    const userResults = await db.insert(usersTable)
      .values([
        { email: 'creator@example.com', name: 'Creator User' },
        { email: 'other@example.com', name: 'Other User' }
      ])
      .returning()
      .execute();

    const creatorId = userResults[0].id;
    const otherId = userResults[1].id;

    // Create bill split by the creator
    const billSplitResult = await db.insert(billSplitsTable)
      .values({
        creator_user_id: creatorId,
        title: 'Dinner Bill',
        total_amount: '50.00',
        description: 'Group dinner'
      })
      .returning()
      .execute();

    const result = await getBillSplits(creatorId);

    expect(result).toHaveLength(1);
    expect(result[0].id).toEqual(billSplitResult[0].id);
    expect(result[0].title).toEqual('Dinner Bill');
    expect(result[0].total_amount).toEqual(50.00);
    expect(typeof result[0].total_amount).toEqual('number');
    expect(result[0].description).toEqual('Group dinner');
    expect(result[0].creator_user_id).toEqual(creatorId);
    expect(result[0].created_at).toBeInstanceOf(Date);
    expect(result[0].updated_at).toBeInstanceOf(Date);
  });

  it('should return bill splits where user is a participant', async () => {
    // Create test users
    const userResults = await db.insert(usersTable)
      .values([
        { email: 'creator@example.com', name: 'Creator User' },
        { email: 'participant@example.com', name: 'Participant User' }
      ])
      .returning()
      .execute();

    const creatorId = userResults[0].id;
    const participantId = userResults[1].id;

    // Create bill split by the creator
    const billSplitResult = await db.insert(billSplitsTable)
      .values({
        creator_user_id: creatorId,
        title: 'Movie Tickets',
        total_amount: '30.00',
        description: 'Group movie night'
      })
      .returning()
      .execute();

    const billSplitId = billSplitResult[0].id;

    // Add participant
    await db.insert(billSplitParticipantsTable)
      .values({
        bill_split_id: billSplitId,
        user_id: participantId,
        amount_owed: '15.00',
        status: 'pending'
      })
      .execute();

    const result = await getBillSplits(participantId);

    expect(result).toHaveLength(1);
    expect(result[0].id).toEqual(billSplitId);
    expect(result[0].title).toEqual('Movie Tickets');
    expect(result[0].total_amount).toEqual(30.00);
    expect(result[0].creator_user_id).toEqual(creatorId);
  });

  it('should return bill splits where user is both creator and participant without duplicates', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'user@example.com',
        name: 'Test User'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create bill split by the user
    const billSplitResult = await db.insert(billSplitsTable)
      .values({
        creator_user_id: userId,
        title: 'Lunch Split',
        total_amount: '40.00',
        description: 'Office lunch'
      })
      .returning()
      .execute();

    const billSplitId = billSplitResult[0].id;

    // Add same user as participant (edge case)
    await db.insert(billSplitParticipantsTable)
      .values({
        bill_split_id: billSplitId,
        user_id: userId,
        amount_owed: '20.00',
        status: 'accepted'
      })
      .execute();

    const result = await getBillSplits(userId);

    expect(result).toHaveLength(1);
    expect(result[0].id).toEqual(billSplitId);
    expect(result[0].title).toEqual('Lunch Split');
    expect(result[0].total_amount).toEqual(40.00);
  });

  it('should return multiple bill splits sorted by created_at descending', async () => {
    // Create test users
    const userResults = await db.insert(usersTable)
      .values([
        { email: 'user1@example.com', name: 'User 1' },
        { email: 'user2@example.com', name: 'User 2' }
      ])
      .returning()
      .execute();

    const user1Id = userResults[0].id;
    const user2Id = userResults[1].id;

    // Create multiple bill splits with different timestamps
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // First split (older)
    const split1Result = await db.insert(billSplitsTable)
      .values({
        creator_user_id: user2Id,
        title: 'Old Split',
        total_amount: '20.00',
        description: 'Older split'
      })
      .returning()
      .execute();

    // Add user1 as participant to first split
    await db.insert(billSplitParticipantsTable)
      .values({
        bill_split_id: split1Result[0].id,
        user_id: user1Id,
        amount_owed: '10.00',
        status: 'pending'
      })
      .execute();

    // Second split (newer) - created by user1
    const split2Result = await db.insert(billSplitsTable)
      .values({
        creator_user_id: user1Id,
        title: 'New Split',
        total_amount: '60.00',
        description: 'Newer split'
      })
      .returning()
      .execute();

    const result = await getBillSplits(user1Id);

    expect(result).toHaveLength(2);
    // Should be sorted by created_at descending (newer first)
    expect(result[0].title).toEqual('New Split');
    expect(result[0].total_amount).toEqual(60.00);
    expect(result[1].title).toEqual('Old Split');
    expect(result[1].total_amount).toEqual(20.00);
    
    // Verify sorting order
    expect(result[0].created_at.getTime()).toBeGreaterThanOrEqual(result[1].created_at.getTime());
  });

  it('should handle bill splits with null description', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'user@example.com',
        name: 'Test User'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create bill split with null description
    const billSplitResult = await db.insert(billSplitsTable)
      .values({
        creator_user_id: userId,
        title: 'No Description Split',
        total_amount: '25.00',
        description: null
      })
      .returning()
      .execute();

    const result = await getBillSplits(userId);

    expect(result).toHaveLength(1);
    expect(result[0].title).toEqual('No Description Split');
    expect(result[0].description).toBeNull();
    expect(result[0].total_amount).toEqual(25.00);
  });

  it('should return empty array for non-existent user', async () => {
    const nonExistentUserId = 99999;

    const result = await getBillSplits(nonExistentUserId);

    expect(result).toEqual([]);
  });

  it('should handle large bill split amounts correctly', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'user@example.com',
        name: 'Test User'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create bill split with large amount
    await db.insert(billSplitsTable)
      .values({
        creator_user_id: userId,
        title: 'Expensive Split',
        total_amount: '999999.99',
        description: 'Large amount test'
      })
      .returning()
      .execute();

    const result = await getBillSplits(userId);

    expect(result).toHaveLength(1);
    expect(result[0].total_amount).toEqual(999999.99);
    expect(typeof result[0].total_amount).toEqual('number');
  });
});