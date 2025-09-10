import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { billRemindersTable, usersTable } from '../db/schema';
import { type CreateBillReminderInput } from '../schema';
import { createBillReminder } from '../handlers/create_bill_reminder';
import { eq } from 'drizzle-orm';

describe('createBillReminder', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Create a test user first since bill reminders require valid user_id
  const createTestUser = async () => {
    const result = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        name: 'Test User'
      })
      .returning()
      .execute();
    return result[0];
  };

  const testInput: CreateBillReminderInput = {
    user_id: 1, // Will be updated with actual user ID
    title: 'Monthly Rent',
    description: 'Monthly rent payment for apartment',
    amount: 1500.00,
    due_date: new Date('2024-01-15T09:00:00Z'),
    category: 'bills',
    is_recurring: true,
    recurrence_interval: 'monthly'
  };

  it('should create a bill reminder successfully', async () => {
    const user = await createTestUser();
    const input = { ...testInput, user_id: user.id };

    const result = await createBillReminder(input);

    // Basic field validation
    expect(result.id).toBeDefined();
    expect(result.user_id).toEqual(user.id);
    expect(result.title).toEqual('Monthly Rent');
    expect(result.description).toEqual('Monthly rent payment for apartment');
    expect(result.amount).toEqual(1500.00);
    expect(typeof result.amount).toBe('number'); // Verify numeric conversion
    expect(result.due_date).toBeInstanceOf(Date);
    expect(result.category).toEqual('bills');
    expect(result.status).toEqual('pending');
    expect(result.is_recurring).toBe(true);
    expect(result.recurrence_interval).toEqual('monthly');
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save bill reminder to database', async () => {
    const user = await createTestUser();
    const input = { ...testInput, user_id: user.id };

    const result = await createBillReminder(input);

    // Query using proper drizzle syntax
    const billReminders = await db.select()
      .from(billRemindersTable)
      .where(eq(billRemindersTable.id, result.id))
      .execute();

    expect(billReminders).toHaveLength(1);
    const saved = billReminders[0];
    expect(saved.title).toEqual('Monthly Rent');
    expect(saved.description).toEqual('Monthly rent payment for apartment');
    expect(parseFloat(saved.amount)).toEqual(1500.00); // Verify database storage as string
    expect(saved.due_date).toBeInstanceOf(Date);
    expect(saved.category).toEqual('bills');
    expect(saved.status).toEqual('pending');
    expect(saved.is_recurring).toBe(true);
    expect(saved.recurrence_interval).toEqual('monthly');
    expect(saved.created_at).toBeInstanceOf(Date);
  });

  it('should create non-recurring bill reminder with defaults', async () => {
    const user = await createTestUser();
    const simpleInput: CreateBillReminderInput = {
      user_id: user.id,
      title: 'Electric Bill',
      amount: 85.50,
      due_date: new Date('2024-02-01T00:00:00Z'),
      category: 'bills',
      is_recurring: false
      // description and recurrence_interval are optional
    };

    const result = await createBillReminder(simpleInput);

    expect(result.title).toEqual('Electric Bill');
    expect(result.description).toBeNull();
    expect(result.amount).toEqual(85.50);
    expect(result.is_recurring).toBe(false); // Default applied
    expect(result.recurrence_interval).toBeNull();
    expect(result.status).toEqual('pending'); // Always defaults to pending
  });

  it('should handle different categories correctly', async () => {
    const user = await createTestUser();
    const categories = ['food', 'transport', 'healthcare', 'education'] as const;

    for (const category of categories) {
      const input: CreateBillReminderInput = {
        user_id: user.id,
        title: `${category} bill`,
        amount: 100.00,
        due_date: new Date('2024-03-01T00:00:00Z'),
        category: category,
        is_recurring: false
      };

      const result = await createBillReminder(input);
      expect(result.category).toEqual(category);
    }
  });

  it('should handle different recurrence intervals correctly', async () => {
    const user = await createTestUser();
    const intervals = ['weekly', 'monthly', 'yearly'] as const;

    for (const interval of intervals) {
      const input: CreateBillReminderInput = {
        user_id: user.id,
        title: `${interval} reminder`,
        amount: 50.00,
        due_date: new Date('2024-04-01T00:00:00Z'),
        category: 'bills',
        is_recurring: true,
        recurrence_interval: interval
      };

      const result = await createBillReminder(input);
      expect(result.recurrence_interval).toEqual(interval);
      expect(result.is_recurring).toBe(true);
    }
  });

  it('should handle decimal amounts correctly', async () => {
    const user = await createTestUser();
    const input: CreateBillReminderInput = {
      user_id: user.id,
      title: 'Precise Amount',
      amount: 123.45, // Test precision handling - use 2 decimal places for numeric(15,2)
      due_date: new Date('2024-05-01T00:00:00Z'),
      category: 'other',
      is_recurring: false
    };

    const result = await createBillReminder(input);
    expect(result.amount).toEqual(123.45);
    expect(typeof result.amount).toBe('number');

    // Verify it's stored correctly in database
    const saved = await db.select()
      .from(billRemindersTable)
      .where(eq(billRemindersTable.id, result.id))
      .execute();
    
    expect(parseFloat(saved[0].amount)).toEqual(123.45);
  });

  it('should throw error for non-existent user', async () => {
    const input: CreateBillReminderInput = {
      user_id: 99999, // Non-existent user ID
      title: 'Invalid User Bill',
      amount: 100.00,
      due_date: new Date('2024-06-01T00:00:00Z'),
      category: 'bills',
      is_recurring: false
    };

    await expect(createBillReminder(input)).rejects.toThrow(/User with id 99999 does not exist/i);
  });

  it('should handle null description correctly', async () => {
    const user = await createTestUser();
    const input: CreateBillReminderInput = {
      user_id: user.id,
      title: 'No Description Bill',
      description: null, // Explicitly null
      amount: 75.25,
      due_date: new Date('2024-07-01T00:00:00Z'),
      category: 'entertainment',
      is_recurring: false
    };

    const result = await createBillReminder(input);
    expect(result.description).toBeNull();

    // Verify in database
    const saved = await db.select()
      .from(billRemindersTable)
      .where(eq(billRemindersTable.id, result.id))
      .execute();
    
    expect(saved[0].description).toBeNull();
  });
});