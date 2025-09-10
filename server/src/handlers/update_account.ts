import { db } from '../db';
import { accountsTable } from '../db/schema';
import { type UpdateAccountInput, type Account } from '../schema';
import { eq } from 'drizzle-orm';

export const updateAccount = async (input: UpdateAccountInput): Promise<Account> => {
  try {
    // Check if the account exists first
    const existingAccount = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, input.id))
      .execute();

    if (existingAccount.length === 0) {
      throw new Error(`Account with id ${input.id} not found`);
    }

    // Build update object with only provided fields
    const updateData: Partial<typeof accountsTable.$inferInsert> = {};
    
    if (input.name !== undefined) {
      updateData.name = input.name;
    }
    
    if (input.balance !== undefined) {
      updateData.balance = input.balance.toString(); // Convert number to string for numeric column
    }
    
    if (input.currency !== undefined) {
      updateData.currency = input.currency;
    }
    
    if (input.is_active !== undefined) {
      updateData.is_active = input.is_active;
    }

    // Always update the updated_at timestamp
    updateData.updated_at = new Date();

    // Perform the update
    const result = await db.update(accountsTable)
      .set(updateData)
      .where(eq(accountsTable.id, input.id))
      .returning()
      .execute();

    // Convert numeric fields back to numbers before returning
    const account = result[0];
    return {
      ...account,
      balance: parseFloat(account.balance) // Convert string back to number
    };
  } catch (error) {
    console.error('Account update failed:', error);
    throw error;
  }
};