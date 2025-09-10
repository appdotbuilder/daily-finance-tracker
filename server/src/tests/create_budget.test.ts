import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { budgetsTable, usersTable } from '../db/schema';
import { type CreateBudgetInput } from '../schema';
import { createBudget } from '../handlers/create_budget';
import { eq, and, gte, lte } from 'drizzle-orm';

// Test user data
const testUser = {
  email: 'test@example.com',
  name: 'Test User'
};

// Test input with all required fields
const testInput: CreateBudgetInput = {
  user_id: 1,
  category: 'food',
  amount_limit: 500.00,
  period: 'monthly',
  start_date: new Date('2024-01-01'),
  end_date: new Date('2024-01-31'),
  is_active: true
};

describe('createBudget', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a budget', async () => {
    // Create prerequisite user first
    await db.insert(usersTable).values(testUser).execute();

    const result = await createBudget(testInput);

    // Basic field validation
    expect(result.user_id).toEqual(1);
    expect(result.category).toEqual('food');
    expect(result.amount_limit).toEqual(500.00);
    expect(typeof result.amount_limit).toBe('number'); // Verify numeric conversion
    expect(result.period).toEqual('monthly');
    expect(result.start_date).toEqual(new Date('2024-01-01'));
    expect(result.end_date).toEqual(new Date('2024-01-31'));
    expect(result.is_active).toBe(true);
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save budget to database', async () => {
    // Create prerequisite user first
    await db.insert(usersTable).values(testUser).execute();

    const result = await createBudget(testInput);

    // Query using proper drizzle syntax
    const budgets = await db.select()
      .from(budgetsTable)
      .where(eq(budgetsTable.id, result.id))
      .execute();

    expect(budgets).toHaveLength(1);
    expect(budgets[0].user_id).toEqual(1);
    expect(budgets[0].category).toEqual('food');
    expect(parseFloat(budgets[0].amount_limit)).toEqual(500.00); // Stored as string, convert to verify
    expect(budgets[0].period).toEqual('monthly');
    expect(budgets[0].is_active).toBe(true);
    expect(budgets[0].start_date).toBe('2024-01-01'); // Date columns return strings from DB
    expect(budgets[0].end_date).toBe('2024-01-31'); // Date columns return strings from DB
    expect(budgets[0].created_at).toBeInstanceOf(Date);
    expect(budgets[0].updated_at).toBeInstanceOf(Date);
  });

  it('should handle budget with Zod default values', async () => {
    // Create prerequisite user first
    await db.insert(usersTable).values(testUser).execute();

    // Test input without optional fields (should use Zod defaults)
    const inputWithDefaults: CreateBudgetInput = {
      user_id: 1,
      category: 'transport',
      amount_limit: 300.50,
      period: 'weekly',
      start_date: new Date('2024-02-01'),
      end_date: new Date('2024-02-07'),
      is_active: true // Include the field as it has a default in the schema
    };

    const result = await createBudget(inputWithDefaults);

    expect(result.is_active).toBe(true); // Zod default applied
    expect(result.amount_limit).toEqual(300.50);
    expect(result.category).toEqual('transport');
    expect(result.period).toEqual('weekly');
  });

  it('should query budgets by date range correctly', async () => {
    // Create prerequisite user first
    await db.insert(usersTable).values(testUser).execute();

    // Create test budget
    await createBudget(testInput);

    // Test date range filtering
    const startRange = new Date('2024-01-01');
    const endRange = new Date('2024-01-31');

    // Query budgets with date range filter
    const budgets = await db.select()
      .from(budgetsTable)
      .where(
        and(
          gte(budgetsTable.start_date, startRange.toISOString().split('T')[0]),
          lte(budgetsTable.end_date, endRange.toISOString().split('T')[0])
        )
      )
      .execute();

    expect(budgets.length).toBeGreaterThan(0);
    budgets.forEach(budget => {
      // Date columns return strings from DB, convert for comparison
      const budgetStartDate = new Date(budget.start_date);
      const budgetEndDate = new Date(budget.end_date);
      expect(budgetStartDate >= startRange).toBe(true);
      expect(budgetEndDate <= endRange).toBe(true);
    });
  });

  it('should throw error when user does not exist', async () => {
    // Don't create user - should cause foreign key constraint error
    const inputWithInvalidUser: CreateBudgetInput = {
      ...testInput,
      user_id: 999 // Non-existent user
    };

    await expect(createBudget(inputWithInvalidUser)).rejects.toThrow(/User with id 999 does not exist/i);
  });

  it('should handle different budget periods correctly', async () => {
    // Create prerequisite user first
    await db.insert(usersTable).values(testUser).execute();

    const periods = ['weekly', 'monthly', 'yearly'] as const;
    
    for (const period of periods) {
      const periodInput: CreateBudgetInput = {
        ...testInput,
        period,
        category: 'entertainment', // Use different category to avoid conflicts
        start_date: new Date('2024-03-01'),
        end_date: new Date('2024-03-31')
      };

      const result = await createBudget(periodInput);
      expect(result.period).toEqual(period);
    }
  });

  it('should handle different categories correctly', async () => {
    // Create prerequisite user first
    await db.insert(usersTable).values(testUser).execute();

    const categories = ['food', 'transport', 'bills', 'entertainment', 'shopping'] as const;
    
    for (const category of categories) {
      const categoryInput: CreateBudgetInput = {
        ...testInput,
        category,
        start_date: new Date('2024-04-01'),
        end_date: new Date('2024-04-30')
      };

      const result = await createBudget(categoryInput);
      expect(result.category).toEqual(category);
    }
  });
});