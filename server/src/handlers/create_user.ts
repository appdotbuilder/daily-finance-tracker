import { db } from '../db';
import { usersTable } from '../db/schema';
import { type User } from '../schema';

export const createUser = async (input: { email: string; name: string }): Promise<User> => {
  try {
    // Insert user record
    const result = await db.insert(usersTable)
      .values({
        email: input.email,
        name: input.name
      })
      .returning()
      .execute();

    // Return the created user
    return result[0];
  } catch (error) {
    console.error('User creation failed:', error);
    throw error;
  }
};