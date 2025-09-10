import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, budgetsTable } from '../db/schema';
import { getBudgets } from '../handlers/get_budgets';
import { eq } from 'drizzle-orm';

describe('getBudgets', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUserId: number;
  let testUser2Id: number;

  beforeEach(async () => {
    // Create test users
    const users = await db.insert(usersTable)
      .values([
        {
          email: 'testuser@example.com',
          name: 'Test User'
        },
        {
          email: 'testuser2@example.com',
          name: 'Test User 2'
        }
      ])
      .returning()
      .execute();

    testUserId = users[0].id;
    testUser2Id = users[1].id;
  });

  it('should return empty array when user has no budgets', async () => {
    const result = await getBudgets(testUserId);

    expect(result).toEqual([]);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should return active budgets for specific user only', async () => {
    // Create budgets for test user
    await db.insert(budgetsTable)
      .values([
        {
          user_id: testUserId,
          category: 'food',
          amount_limit: '500.00',
          period: 'monthly',
          start_date: '2024-01-01',
          end_date: '2024-01-31',
          is_active: true
        },
        {
          user_id: testUserId,
          category: 'transport',
          amount_limit: '200.50',
          period: 'weekly',
          start_date: '2024-01-01',
          end_date: '2024-01-07',
          is_active: true
        }
      ])
      .execute();

    // Create budget for different user
    await db.insert(budgetsTable)
      .values({
        user_id: testUser2Id,
        category: 'entertainment',
        amount_limit: '300.00',
        period: 'monthly',
        start_date: '2024-01-01',
        end_date: '2024-01-31',
        is_active: true
      })
      .execute();

    const result = await getBudgets(testUserId);

    expect(result).toHaveLength(2);
    result.forEach(budget => {
      expect(budget.user_id).toBe(testUserId);
      expect(budget.is_active).toBe(true);
    });
  });

  it('should only return active budgets, not inactive ones', async () => {
    // Create both active and inactive budgets
    await db.insert(budgetsTable)
      .values([
        {
          user_id: testUserId,
          category: 'food',
          amount_limit: '500.00',
          period: 'monthly',
          start_date: '2024-01-01',
          end_date: '2024-01-31',
          is_active: true
        },
        {
          user_id: testUserId,
          category: 'transport',
          amount_limit: '200.00',
          period: 'weekly',
          start_date: '2024-01-01',
          end_date: '2024-01-07',
          is_active: false
        },
        {
          user_id: testUserId,
          category: 'entertainment',
          amount_limit: '300.00',
          period: 'monthly',
          start_date: '2024-01-01',
          end_date: '2024-01-31',
          is_active: true
        }
      ])
      .execute();

    const result = await getBudgets(testUserId);

    expect(result).toHaveLength(2);
    result.forEach(budget => {
      expect(budget.is_active).toBe(true);
    });
  });

  it('should convert numeric amount_limit to number type', async () => {
    await db.insert(budgetsTable)
      .values({
        user_id: testUserId,
        category: 'food',
        amount_limit: '1500.75',
        period: 'monthly',
        start_date: '2024-01-01',
        end_date: '2024-01-31',
        is_active: true
      })
      .execute();

    const result = await getBudgets(testUserId);

    expect(result).toHaveLength(1);
    expect(typeof result[0].amount_limit).toBe('number');
    expect(result[0].amount_limit).toBe(1500.75);
  });

  it('should return all budget fields correctly', async () => {
    const testStartDate = new Date('2024-01-01');
    const testEndDate = new Date('2024-01-31');

    await db.insert(budgetsTable)
      .values({
        user_id: testUserId,
        category: 'bills',
        amount_limit: '800.25',
        period: 'monthly',
        start_date: '2024-01-01',
        end_date: '2024-01-31',
        is_active: true
      })
      .execute();

    const result = await getBudgets(testUserId);

    expect(result).toHaveLength(1);
    const budget = result[0];

    expect(budget.id).toBeDefined();
    expect(budget.user_id).toBe(testUserId);
    expect(budget.category).toBe('bills');
    expect(budget.amount_limit).toBe(800.25);
    expect(budget.period).toBe('monthly');
    expect(budget.start_date).toEqual(testStartDate);
    expect(budget.end_date).toEqual(testEndDate);
    expect(budget.is_active).toBe(true);
    expect(budget.created_at).toBeInstanceOf(Date);
    expect(budget.updated_at).toBeInstanceOf(Date);
  });

  it('should handle multiple budgets with different categories and periods', async () => {
    await db.insert(budgetsTable)
      .values([
        {
          user_id: testUserId,
          category: 'food',
          amount_limit: '500.00',
          period: 'monthly',
          start_date: '2024-01-01',
          end_date: '2024-01-31',
          is_active: true
        },
        {
          user_id: testUserId,
          category: 'transport',
          amount_limit: '150.50',
          period: 'weekly',
          start_date: '2024-01-01',
          end_date: '2024-01-07',
          is_active: true
        },
        {
          user_id: testUserId,
          category: 'entertainment',
          amount_limit: '1000.75',
          period: 'yearly',
          start_date: '2024-01-01',
          end_date: '2024-12-31',
          is_active: true
        }
      ])
      .execute();

    const result = await getBudgets(testUserId);

    expect(result).toHaveLength(3);

    // Verify each budget has correct data
    const categories = result.map(b => b.category).sort();
    expect(categories).toEqual(['entertainment', 'food', 'transport']);

    const periods = result.map(b => b.period).sort();
    expect(periods).toEqual(['monthly', 'weekly', 'yearly']);

    // Verify numeric conversion worked correctly
    result.forEach(budget => {
      expect(typeof budget.amount_limit).toBe('number');
      expect(budget.amount_limit).toBeGreaterThan(0);
    });
  });

  it('should return empty array for non-existent user', async () => {
    const nonExistentUserId = 99999;
    const result = await getBudgets(nonExistentUserId);

    expect(result).toEqual([]);
    expect(Array.isArray(result)).toBe(true);
  });
});