import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, billRemindersTable } from '../db/schema';
import { type UpdateBillReminderInput, type CreateBillReminderInput } from '../schema';
import { updateBillReminder } from '../handlers/update_bill_reminder';
import { eq } from 'drizzle-orm';

// Test user for creating bill reminders
const testUser = {
  email: 'test@example.com',
  name: 'Test User'
};

// Base bill reminder for testing
const baseBillReminder: CreateBillReminderInput = {
  user_id: 1, // Will be set after creating test user
  title: 'Electric Bill',
  description: 'Monthly electric bill payment',
  amount: 120.50,
  due_date: new Date('2024-02-15'),
  category: 'bills',
  is_recurring: true,
  recurrence_interval: 'monthly'
};

describe('updateBillReminder', () => {
  let testUserId: number;
  let testReminderId: number;

  beforeEach(async () => {
    await createDB();
    
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    testUserId = userResult[0].id;

    // Create test bill reminder
    const reminderResult = await db.insert(billRemindersTable)
      .values({
        user_id: testUserId,
        title: baseBillReminder.title,
        description: baseBillReminder.description || null,
        amount: baseBillReminder.amount.toString(),
        due_date: baseBillReminder.due_date,
        category: baseBillReminder.category,
        is_recurring: baseBillReminder.is_recurring || false,
        recurrence_interval: baseBillReminder.recurrence_interval || null
      })
      .returning()
      .execute();
    testReminderId = reminderResult[0].id;
  });

  afterEach(resetDB);

  it('should update bill reminder title', async () => {
    const input: UpdateBillReminderInput = {
      id: testReminderId,
      title: 'Updated Electric Bill'
    };

    const result = await updateBillReminder(input);

    expect(result.id).toEqual(testReminderId);
    expect(result.title).toEqual('Updated Electric Bill');
    expect(result.description).toEqual(baseBillReminder.description || null);
    expect(result.amount).toEqual(120.50);
    expect(typeof result.amount).toBe('number');
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update bill reminder amount', async () => {
    const input: UpdateBillReminderInput = {
      id: testReminderId,
      amount: 150.75
    };

    const result = await updateBillReminder(input);

    expect(result.id).toEqual(testReminderId);
    expect(result.amount).toEqual(150.75);
    expect(typeof result.amount).toBe('number');
    expect(result.title).toEqual(baseBillReminder.title);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update bill reminder status', async () => {
    const input: UpdateBillReminderInput = {
      id: testReminderId,
      status: 'completed'
    };

    const result = await updateBillReminder(input);

    expect(result.id).toEqual(testReminderId);
    expect(result.status).toEqual('completed');
    expect(result.title).toEqual(baseBillReminder.title);
    expect(result.amount).toEqual(120.50);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update multiple fields at once', async () => {
    const input: UpdateBillReminderInput = {
      id: testReminderId,
      title: 'Gas & Electric Bill',
      amount: 180.25,
      status: 'overdue',
      description: 'Combined utility bill',
      category: 'bills',
      is_recurring: false,
      recurrence_interval: null
    };

    const result = await updateBillReminder(input);

    expect(result.id).toEqual(testReminderId);
    expect(result.title).toEqual('Gas & Electric Bill');
    expect(result.amount).toEqual(180.25);
    expect(typeof result.amount).toBe('number');
    expect(result.status).toEqual('overdue');
    expect(result.description).toEqual('Combined utility bill');
    expect(result.category).toEqual('bills');
    expect(result.is_recurring).toEqual(false);
    expect(result.recurrence_interval).toBeNull();
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update due date correctly', async () => {
    const newDueDate = new Date('2024-03-20');
    const input: UpdateBillReminderInput = {
      id: testReminderId,
      due_date: newDueDate
    };

    const result = await updateBillReminder(input);

    expect(result.id).toEqual(testReminderId);
    expect(result.due_date).toBeInstanceOf(Date);
    expect(result.due_date.getTime()).toEqual(newDueDate.getTime());
    expect(result.title).toEqual(baseBillReminder.title);
  });

  it('should save updated bill reminder to database', async () => {
    const input: UpdateBillReminderInput = {
      id: testReminderId,
      title: 'Database Update Test',
      amount: 99.99
    };

    await updateBillReminder(input);

    // Verify changes were persisted in database
    const reminders = await db.select()
      .from(billRemindersTable)
      .where(eq(billRemindersTable.id, testReminderId))
      .execute();

    expect(reminders).toHaveLength(1);
    expect(reminders[0].title).toEqual('Database Update Test');
    expect(parseFloat(reminders[0].amount)).toEqual(99.99);
    expect(reminders[0].updated_at).toBeInstanceOf(Date);
  });

  it('should update recurring settings correctly', async () => {
    const input: UpdateBillReminderInput = {
      id: testReminderId,
      is_recurring: false,
      recurrence_interval: null
    };

    const result = await updateBillReminder(input);

    expect(result.id).toEqual(testReminderId);
    expect(result.is_recurring).toEqual(false);
    expect(result.recurrence_interval).toBeNull();
  });

  it('should handle nullable description updates', async () => {
    const input: UpdateBillReminderInput = {
      id: testReminderId,
      description: null
    };

    const result = await updateBillReminder(input);

    expect(result.id).toEqual(testReminderId);
    expect(result.description).toBeNull();
    expect(result.title).toEqual(baseBillReminder.title);
  });

  it('should throw error when bill reminder not found', async () => {
    const input: UpdateBillReminderInput = {
      id: 99999,
      title: 'Non-existent Reminder'
    };

    await expect(updateBillReminder(input)).rejects.toThrow(/Bill reminder with id 99999 not found/i);
  });

  it('should update category correctly', async () => {
    const input: UpdateBillReminderInput = {
      id: testReminderId,
      category: 'healthcare'
    };

    const result = await updateBillReminder(input);

    expect(result.id).toEqual(testReminderId);
    expect(result.category).toEqual('healthcare');
    expect(result.title).toEqual(baseBillReminder.title);
  });

  it('should handle partial updates without affecting other fields', async () => {
    const input: UpdateBillReminderInput = {
      id: testReminderId,
      status: 'completed'
    };

    const result = await updateBillReminder(input);

    // Verify only status was changed, other fields remain the same
    expect(result.status).toEqual('completed');
    expect(result.title).toEqual(baseBillReminder.title);
    expect(result.amount).toEqual(baseBillReminder.amount);
    expect(result.category).toEqual(baseBillReminder.category);
    expect(result.is_recurring).toEqual(baseBillReminder.is_recurring);
    expect(result.recurrence_interval).toEqual(baseBillReminder.recurrence_interval || null);
  });
});