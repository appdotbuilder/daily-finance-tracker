import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, billRemindersTable } from '../db/schema';
import { getBillReminders } from '../handlers/get_bill_reminders';

describe('getBillReminders', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUser: { id: number };
  let anotherUser: { id: number };

  beforeEach(async () => {
    // Create test users
    const users = await db.insert(usersTable)
      .values([
        { email: 'test@example.com', name: 'Test User' },
        { email: 'another@example.com', name: 'Another User' }
      ])
      .returning()
      .execute();
    
    testUser = users[0];
    anotherUser = users[1];
  });

  it('should return empty array when user has no bill reminders', async () => {
    const result = await getBillReminders(testUser.id);

    expect(result).toEqual([]);
  });

  it('should return all bill reminders for a user', async () => {
    // Create test bill reminders
    await db.insert(billRemindersTable)
      .values([
        {
          user_id: testUser.id,
          title: 'Electricity Bill',
          description: 'Monthly electricity payment',
          amount: '150.50',
          due_date: new Date('2024-01-15'),
          category: 'bills',
          status: 'pending',
          is_recurring: true,
          recurrence_interval: 'monthly'
        },
        {
          user_id: testUser.id,
          title: 'Internet Bill',
          description: 'Monthly internet payment',
          amount: '79.99',
          due_date: new Date('2024-01-20'),
          category: 'bills',
          status: 'completed',
          is_recurring: true,
          recurrence_interval: 'monthly'
        },
        {
          user_id: anotherUser.id, // Different user - should not be returned
          title: 'Gas Bill',
          description: 'Monthly gas payment',
          amount: '85.00',
          due_date: new Date('2024-01-10'),
          category: 'bills',
          status: 'pending',
          is_recurring: false,
          recurrence_interval: null
        }
      ])
      .execute();

    const result = await getBillReminders(testUser.id);

    expect(result).toHaveLength(2);
    
    // Check first reminder
    const electricityBill = result.find(r => r.title === 'Electricity Bill');
    expect(electricityBill).toBeDefined();
    expect(electricityBill!.amount).toBe(150.50);
    expect(typeof electricityBill!.amount).toBe('number');
    expect(electricityBill!.description).toBe('Monthly electricity payment');
    expect(electricityBill!.category).toBe('bills');
    expect(electricityBill!.status).toBe('pending');
    expect(electricityBill!.is_recurring).toBe(true);
    expect(electricityBill!.recurrence_interval).toBe('monthly');

    // Check second reminder
    const internetBill = result.find(r => r.title === 'Internet Bill');
    expect(internetBill).toBeDefined();
    expect(internetBill!.amount).toBe(79.99);
    expect(typeof internetBill!.amount).toBe('number');
    expect(internetBill!.status).toBe('completed');
  });

  it('should filter by status', async () => {
    // Create test bill reminders with different statuses
    await db.insert(billRemindersTable)
      .values([
        {
          user_id: testUser.id,
          title: 'Pending Bill',
          amount: '100.00',
          due_date: new Date('2024-01-15'),
          category: 'bills',
          status: 'pending',
          is_recurring: false,
          recurrence_interval: null
        },
        {
          user_id: testUser.id,
          title: 'Completed Bill',
          amount: '200.00',
          due_date: new Date('2024-01-20'),
          category: 'bills',
          status: 'completed',
          is_recurring: false,
          recurrence_interval: null
        },
        {
          user_id: testUser.id,
          title: 'Overdue Bill',
          amount: '300.00',
          due_date: new Date('2024-01-10'),
          category: 'bills',
          status: 'overdue',
          is_recurring: false,
          recurrence_interval: null
        }
      ])
      .execute();

    // Test filtering by pending status
    const pendingResult = await getBillReminders(testUser.id, { status: 'pending' });
    expect(pendingResult).toHaveLength(1);
    expect(pendingResult[0].title).toBe('Pending Bill');
    expect(pendingResult[0].status).toBe('pending');

    // Test filtering by completed status
    const completedResult = await getBillReminders(testUser.id, { status: 'completed' });
    expect(completedResult).toHaveLength(1);
    expect(completedResult[0].title).toBe('Completed Bill');
    expect(completedResult[0].status).toBe('completed');

    // Test filtering by overdue status
    const overdueResult = await getBillReminders(testUser.id, { status: 'overdue' });
    expect(overdueResult).toHaveLength(1);
    expect(overdueResult[0].title).toBe('Overdue Bill');
    expect(overdueResult[0].status).toBe('overdue');
  });

  it('should filter by date range', async () => {
    // Create test bill reminders with different due dates
    await db.insert(billRemindersTable)
      .values([
        {
          user_id: testUser.id,
          title: 'Early Bill',
          amount: '100.00',
          due_date: new Date('2024-01-05'),
          category: 'bills',
          status: 'pending',
          is_recurring: false,
          recurrence_interval: null
        },
        {
          user_id: testUser.id,
          title: 'Mid Bill',
          amount: '200.00',
          due_date: new Date('2024-01-15'),
          category: 'bills',
          status: 'pending',
          is_recurring: false,
          recurrence_interval: null
        },
        {
          user_id: testUser.id,
          title: 'Late Bill',
          amount: '300.00',
          due_date: new Date('2024-01-25'),
          category: 'bills',
          status: 'pending',
          is_recurring: false,
          recurrence_interval: null
        }
      ])
      .execute();

    // Test filtering by start date
    const fromMidResult = await getBillReminders(testUser.id, { 
      startDate: new Date('2024-01-10') 
    });
    expect(fromMidResult).toHaveLength(2);
    const titles = fromMidResult.map(r => r.title).sort();
    expect(titles).toEqual(['Late Bill', 'Mid Bill']);

    // Test filtering by end date
    const untilMidResult = await getBillReminders(testUser.id, { 
      endDate: new Date('2024-01-16') 
    });
    expect(untilMidResult).toHaveLength(2);
    const earlierTitles = untilMidResult.map(r => r.title).sort();
    expect(earlierTitles).toEqual(['Early Bill', 'Mid Bill']);

    // Test filtering by date range
    const rangeResult = await getBillReminders(testUser.id, { 
      startDate: new Date('2024-01-10'),
      endDate: new Date('2024-01-20')
    });
    expect(rangeResult).toHaveLength(1);
    expect(rangeResult[0].title).toBe('Mid Bill');
  });

  it('should filter by both status and date range', async () => {
    // Create test bill reminders
    await db.insert(billRemindersTable)
      .values([
        {
          user_id: testUser.id,
          title: 'Pending Early',
          amount: '100.00',
          due_date: new Date('2024-01-05'),
          category: 'bills',
          status: 'pending',
          is_recurring: false,
          recurrence_interval: null
        },
        {
          user_id: testUser.id,
          title: 'Completed Early',
          amount: '200.00',
          due_date: new Date('2024-01-07'),
          category: 'bills',
          status: 'completed',
          is_recurring: false,
          recurrence_interval: null
        },
        {
          user_id: testUser.id,
          title: 'Pending Late',
          amount: '300.00',
          due_date: new Date('2024-01-25'),
          category: 'bills',
          status: 'pending',
          is_recurring: false,
          recurrence_interval: null
        }
      ])
      .execute();

    // Test combined filtering
    const result = await getBillReminders(testUser.id, { 
      status: 'pending',
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-01-10')
    });

    expect(result).toHaveLength(1);
    expect(result[0].title).toBe('Pending Early');
    expect(result[0].status).toBe('pending');
  });

  it('should handle numeric conversions correctly', async () => {
    // Create a bill reminder with decimal amount
    await db.insert(billRemindersTable)
      .values([
        {
          user_id: testUser.id,
          title: 'Test Bill',
          amount: '123.45',
          due_date: new Date('2024-01-15'),
          category: 'bills',
          status: 'pending',
          is_recurring: false,
          recurrence_interval: null
        }
      ])
      .execute();

    const result = await getBillReminders(testUser.id);

    expect(result).toHaveLength(1);
    expect(typeof result[0].amount).toBe('number');
    expect(result[0].amount).toBe(123.45);
  });

  it('should handle null description and recurrence_interval', async () => {
    // Create a bill reminder with null optional fields
    await db.insert(billRemindersTable)
      .values([
        {
          user_id: testUser.id,
          title: 'Simple Bill',
          description: null,
          amount: '50.00',
          due_date: new Date('2024-01-15'),
          category: 'bills',
          status: 'pending',
          is_recurring: false,
          recurrence_interval: null
        }
      ])
      .execute();

    const result = await getBillReminders(testUser.id);

    expect(result).toHaveLength(1);
    expect(result[0].description).toBeNull();
    expect(result[0].recurrence_interval).toBeNull();
    expect(result[0].is_recurring).toBe(false);
  });

  it('should handle non-existent user', async () => {
    const result = await getBillReminders(999999); // Non-existent user ID

    expect(result).toEqual([]);
  });
});