import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { createUser } from '../handlers/create_user';
import { eq } from 'drizzle-orm';

// Simple test input
const testInput = {
  email: 'test@example.com',
  name: 'Test User'
};

describe('createUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a user with valid input', async () => {
    const result = await createUser(testInput);

    // Basic field validation
    expect(result.name).toEqual('Test User');
    expect(result.email).toEqual('test@example.com');
    expect(result.id).toBeDefined();
    expect(typeof result.id).toBe('number');
    expect(result.id).toBeGreaterThan(0);
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save user to database', async () => {
    const result = await createUser(testInput);

    // Query using proper drizzle syntax
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, result.id))
      .execute();

    expect(users).toHaveLength(1);
    expect(users[0].name).toEqual('Test User');
    expect(users[0].email).toEqual('test@example.com');
    expect(users[0].created_at).toBeInstanceOf(Date);
    expect(users[0].updated_at).toBeInstanceOf(Date);
  });

  it('should create user with different email and name', async () => {
    const differentInput = {
      email: 'jane.doe@example.com',
      name: 'Jane Doe'
    };

    const result = await createUser(differentInput);

    expect(result.email).toEqual('jane.doe@example.com');
    expect(result.name).toEqual('Jane Doe');
    expect(result.id).toBeDefined();
  });

  it('should create multiple users with unique IDs', async () => {
    const user1Input = {
      email: 'user1@example.com',
      name: 'User One'
    };

    const user2Input = {
      email: 'user2@example.com',
      name: 'User Two'
    };

    const user1 = await createUser(user1Input);
    const user2 = await createUser(user2Input);

    expect(user1.id).not.toEqual(user2.id);
    expect(user1.email).toEqual('user1@example.com');
    expect(user2.email).toEqual('user2@example.com');
  });

  it('should handle email with special characters', async () => {
    const specialEmailInput = {
      email: 'test.user+tag@example.co.uk',
      name: 'Special Email User'
    };

    const result = await createUser(specialEmailInput);

    expect(result.email).toEqual('test.user+tag@example.co.uk');
    expect(result.name).toEqual('Special Email User');
  });

  it('should handle names with special characters', async () => {
    const specialNameInput = {
      email: 'special@example.com',
      name: "O'Connor-Smith Jr."
    };

    const result = await createUser(specialNameInput);

    expect(result.email).toEqual('special@example.com');
    expect(result.name).toEqual("O'Connor-Smith Jr.");
  });

  it('should reject duplicate email addresses', async () => {
    // Create first user
    await createUser(testInput);

    // Try to create second user with same email
    const duplicateInput = {
      email: 'test@example.com',
      name: 'Another User'
    };

    await expect(createUser(duplicateInput)).rejects.toThrow(/unique/i);
  });

  it('should set timestamps correctly', async () => {
    const beforeCreate = new Date();
    const result = await createUser(testInput);
    const afterCreate = new Date();

    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.created_at.getTime()).toBeGreaterThanOrEqual(beforeCreate.getTime());
    expect(result.created_at.getTime()).toBeLessThanOrEqual(afterCreate.getTime());
    expect(result.updated_at.getTime()).toBeGreaterThanOrEqual(beforeCreate.getTime());
    expect(result.updated_at.getTime()).toBeLessThanOrEqual(afterCreate.getTime());
  });
});