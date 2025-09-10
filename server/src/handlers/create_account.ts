import { db } from '../db';
import { accountsTable, usersTable } from '../db/schema';
import { type CreateAccountInput, type Account } from '../schema';
import { eq } from 'drizzle-orm';

export const createAccount = async (input: CreateAccountInput): Promise<Account> => {
  try {
    // First verify that the user exists
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();
    
    if (users.length === 0) {
      throw new Error(`User with id ${input.user_id} not found`);
    }

    // Insert account record
    const result = await db.insert(accountsTable)
      .values({
        user_id: input.user_id,
        name: input.name,
        account_type: input.account_type,
        balance: input.balance.toString(), // Convert number to string for numeric column
        currency: input.currency, // This has a default value from Zod
        is_active: input.is_active // This has a default value from Zod
      })
      .returning()
      .execute();

    // Convert numeric fields back to numbers before returning
    const account = result[0];
    return {
      ...account,
      balance: parseFloat(account.balance) // Convert string back to number
    };
  } catch (error) {
    console.error('Account creation failed:', error);
    throw error;
  }
};