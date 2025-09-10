import { db } from '../db';
import { transactionsTable, accountsTable, usersTable } from '../db/schema';
import { type CreateTransactionInput, type Transaction } from '../schema';
import { eq } from 'drizzle-orm';

export const createTransaction = async (input: CreateTransactionInput): Promise<Transaction> => {
  try {
    // Verify that the user exists
    const user = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (user.length === 0) {
      throw new Error('User not found');
    }

    // Verify that the account exists and belongs to the user
    const account = await db.select()
      .from(accountsTable)
      .where(eq(accountsTable.id, input.account_id))
      .execute();

    if (account.length === 0) {
      throw new Error('Account not found');
    }

    if (account[0].user_id !== input.user_id) {
      throw new Error('Account does not belong to the specified user');
    }

    // Create the transaction record
    const transactionResult = await db.insert(transactionsTable)
      .values({
        user_id: input.user_id,
        account_id: input.account_id,
        amount: input.amount.toString(), // Convert number to string for numeric column
        transaction_type: input.transaction_type,
        category: input.category,
        description: input.description || null,
        transaction_date: input.transaction_date || new Date()
      })
      .returning()
      .execute();

    const transaction = transactionResult[0];

    // Update account balance based on transaction type
    const currentBalance = parseFloat(account[0].balance);
    let newBalance: number;

    switch (input.transaction_type) {
      case 'income':
        newBalance = currentBalance + input.amount;
        break;
      case 'expense':
        newBalance = currentBalance - input.amount;
        break;
      case 'transfer':
        // For transfers, we assume this is an outgoing transfer (subtract from balance)
        // In a full implementation, you might handle incoming transfers differently
        newBalance = currentBalance - input.amount;
        break;
      default:
        throw new Error('Invalid transaction type');
    }

    // Update the account balance
    await db.update(accountsTable)
      .set({ 
        balance: newBalance.toString(),
        updated_at: new Date()
      })
      .where(eq(accountsTable.id, input.account_id))
      .execute();

    // Return the transaction with numeric fields properly converted
    return {
      ...transaction,
      amount: parseFloat(transaction.amount) // Convert string back to number
    };
  } catch (error) {
    console.error('Transaction creation failed:', error);
    throw error;
  }
};