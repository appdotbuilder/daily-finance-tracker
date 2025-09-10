import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { getUser } from '../handlers/get_user';

describe('getUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return user when user exists', async () => {
    // Create a test user
    const [createdUser] = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        name: 'Test User'
      })
      .returning()
      .execute();

    const result = await getUser(createdUser.id);

    expect(result).not.toBeNull();
    expect(result!.id).toEqual(createdUser.id);
    expect(result!.email).toEqual('test@example.com');
    expect(result!.name).toEqual('Test User');
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.updated_at).toBeInstanceOf(Date);
  });

  it('should return null when user does not exist', async () => {
    const result = await getUser(999);

    expect(result).toBeNull();
  });

  it('should return correct user when multiple users exist', async () => {
    // Create multiple test users
    const [user1] = await db.insert(usersTable)
      .values({
        email: 'user1@example.com',
        name: 'User One'
      })
      .returning()
      .execute();

    const [user2] = await db.insert(usersTable)
      .values({
        email: 'user2@example.com',
        name: 'User Two'
      })
      .returning()
      .execute();

    // Test fetching first user
    const result1 = await getUser(user1.id);
    expect(result1).not.toBeNull();
    expect(result1!.email).toEqual('user1@example.com');
    expect(result1!.name).toEqual('User One');

    // Test fetching second user
    const result2 = await getUser(user2.id);
    expect(result2).not.toBeNull();
    expect(result2!.email).toEqual('user2@example.com');
    expect(result2!.name).toEqual('User Two');
  });

  it('should handle database query correctly', async () => {
    // Create a user with specific data
    const testEmail = 'specific@test.com';
    const testName = 'Specific Test User';
    
    const [createdUser] = await db.insert(usersTable)
      .values({
        email: testEmail,
        name: testName
      })
      .returning()
      .execute();

    const result = await getUser(createdUser.id);

    // Verify all fields are returned correctly
    expect(result).not.toBeNull();
    expect(typeof result!.id).toBe('number');
    expect(result!.id).toEqual(createdUser.id);
    expect(result!.email).toEqual(testEmail);
    expect(result!.name).toEqual(testName);
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.updated_at).toBeInstanceOf(Date);
  });
});