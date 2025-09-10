import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, budgetsTable } from '../db/schema';
import { type UpdateBudgetInput } from '../schema';
import { updateBudget } from '../handlers/update_budget';
import { eq } from 'drizzle-orm';

describe('updateBudget', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let userId: number;
  let budgetId: number;

  beforeEach(async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        name: 'Test User'
      })
      .returning()
      .execute();
    userId = userResult[0].id;

    // Create test budget
    const budgetResult = await db.insert(budgetsTable)
      .values({
        user_id: userId,
        category: 'food',
        amount_limit: '500.00',
        period: 'monthly',
        start_date: '2024-01-01',
        end_date: '2024-01-31',
        is_active: true
      })
      .returning()
      .execute();
    budgetId = budgetResult[0].id;
  });

  it('should update budget amount_limit', async () => {
    const input: UpdateBudgetInput = {
      id: budgetId,
      amount_limit: 750
    };

    const result = await updateBudget(input);

    expect(result.id).toEqual(budgetId);
    expect(result.amount_limit).toEqual(750);
    expect(typeof result.amount_limit).toBe('number');
    expect(result.user_id).toEqual(userId);
    expect(result.category).toEqual('food');
    expect(result.period).toEqual('monthly');
    expect(result.is_active).toBe(true);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update budget period', async () => {
    const input: UpdateBudgetInput = {
      id: budgetId,
      period: 'weekly'
    };

    const result = await updateBudget(input);

    expect(result.period).toEqual('weekly');
    expect(result.amount_limit).toEqual(500); // Should remain unchanged
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update budget dates', async () => {
    const newStartDate = new Date('2024-02-01');
    const newEndDate = new Date('2024-02-29');
    
    const input: UpdateBudgetInput = {
      id: budgetId,
      start_date: newStartDate,
      end_date: newEndDate
    };

    const result = await updateBudget(input);

    expect(result.start_date.toDateString()).toEqual(newStartDate.toDateString());
    expect(result.end_date.toDateString()).toEqual(newEndDate.toDateString());
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update budget active status', async () => {
    const input: UpdateBudgetInput = {
      id: budgetId,
      is_active: false
    };

    const result = await updateBudget(input);

    expect(result.is_active).toBe(false);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update multiple fields simultaneously', async () => {
    const newStartDate = new Date('2024-03-01');
    const newEndDate = new Date('2024-03-31');
    
    const input: UpdateBudgetInput = {
      id: budgetId,
      amount_limit: 1000,
      period: 'yearly',
      start_date: newStartDate,
      end_date: newEndDate,
      is_active: false
    };

    const result = await updateBudget(input);

    expect(result.amount_limit).toEqual(1000);
    expect(result.period).toEqual('yearly');
    expect(result.start_date.toDateString()).toEqual(newStartDate.toDateString());
    expect(result.end_date.toDateString()).toEqual(newEndDate.toDateString());
    expect(result.is_active).toBe(false);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save updates to database', async () => {
    const input: UpdateBudgetInput = {
      id: budgetId,
      amount_limit: 600,
      is_active: false
    };

    await updateBudget(input);

    // Query database to verify changes
    const budgets = await db.select()
      .from(budgetsTable)
      .where(eq(budgetsTable.id, budgetId))
      .execute();

    expect(budgets).toHaveLength(1);
    expect(parseFloat(budgets[0].amount_limit)).toEqual(600);
    expect(budgets[0].is_active).toBe(false);
    expect(budgets[0].updated_at).toBeInstanceOf(Date);
  });

  it('should throw error for non-existent budget', async () => {
    const input: UpdateBudgetInput = {
      id: 99999,
      amount_limit: 500
    };

    await expect(updateBudget(input)).rejects.toThrow(/Budget with id 99999 not found/i);
  });

  it('should handle partial updates without affecting other fields', async () => {
    const input: UpdateBudgetInput = {
      id: budgetId,
      amount_limit: 800
    };

    const result = await updateBudget(input);

    // Verify only amount_limit was updated, other fields remain unchanged
    expect(result.amount_limit).toEqual(800);
    expect(result.category).toEqual('food');
    expect(result.period).toEqual('monthly');
    expect(result.start_date.toDateString()).toEqual(new Date('2024-01-01').toDateString());
    expect(result.end_date.toDateString()).toEqual(new Date('2024-01-31').toDateString());
    expect(result.is_active).toBe(true);
  });

  it('should update updated_at timestamp even with minimal changes', async () => {
    const originalBudget = await db.select()
      .from(budgetsTable)
      .where(eq(budgetsTable.id, budgetId))
      .execute();

    // Wait a small amount to ensure timestamp difference
    await new Promise(resolve => setTimeout(resolve, 10));

    const input: UpdateBudgetInput = {
      id: budgetId,
      amount_limit: 500 // Same value
    };

    const result = await updateBudget(input);

    expect(result.updated_at.getTime()).toBeGreaterThan(originalBudget[0].updated_at.getTime());
  });
});