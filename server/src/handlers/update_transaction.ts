import { db } from '../db';
import { transactionsTable, accountsTable } from '../db/schema';
import { type UpdateTransactionInput, type Transaction } from '../schema';
import { eq } from 'drizzle-orm';

export const updateTransaction = async (input: UpdateTransactionInput): Promise<Transaction> => {
  try {
    // First, get the current transaction to calculate balance changes
    const existingTransactions = await db.select()
      .from(transactionsTable)
      .where(eq(transactionsTable.id, input.id))
      .execute();

    if (existingTransactions.length === 0) {
      throw new Error(`Transaction with id ${input.id} not found`);
    }

    const existingTransaction = existingTransactions[0];

    // Calculate balance adjustment if amount or transaction_type is being changed
    let balanceAdjustment = 0;
    if (input.amount !== undefined || input.transaction_type !== undefined) {
      const oldAmount = parseFloat(existingTransaction.amount);
      const newAmount = input.amount !== undefined ? input.amount : oldAmount;
      const oldType = existingTransaction.transaction_type;
      const newType = input.transaction_type || oldType;

      // Reverse the old transaction's effect on balance
      const oldBalanceEffect = oldType === 'income' ? oldAmount : -oldAmount;
      
      // Calculate the new transaction's effect on balance
      const newBalanceEffect = newType === 'income' ? newAmount : -newAmount;
      
      // Net adjustment needed
      balanceAdjustment = newBalanceEffect - oldBalanceEffect;
    }

    // Build update object with only provided fields
    const updateData: any = {
      updated_at: new Date()
    };

    if (input.amount !== undefined) {
      updateData.amount = input.amount.toString();
    }
    if (input.transaction_type !== undefined) {
      updateData.transaction_type = input.transaction_type;
    }
    if (input.category !== undefined) {
      updateData.category = input.category;
    }
    if (input.description !== undefined) {
      updateData.description = input.description;
    }
    if (input.transaction_date !== undefined) {
      updateData.transaction_date = input.transaction_date;
    }

    // Update the transaction
    const updatedTransactions = await db.update(transactionsTable)
      .set(updateData)
      .where(eq(transactionsTable.id, input.id))
      .returning()
      .execute();

    const updatedTransaction = updatedTransactions[0];

    // Update account balance if there's a balance adjustment needed
    if (balanceAdjustment !== 0) {
      // Get current account balance first
      const accounts = await db.select()
        .from(accountsTable)
        .where(eq(accountsTable.id, existingTransaction.account_id))
        .execute();
      
      const currentBalance = parseFloat(accounts[0].balance);
      const newBalance = currentBalance + balanceAdjustment;

      await db.update(accountsTable)
        .set({
          balance: newBalance.toString(),
          updated_at: new Date()
        })
        .where(eq(accountsTable.id, existingTransaction.account_id))
        .execute();
    }

    // Convert numeric fields back to numbers before returning
    return {
      ...updatedTransaction,
      amount: parseFloat(updatedTransaction.amount)
    };
  } catch (error) {
    console.error('Transaction update failed:', error);
    throw error;
  }
};