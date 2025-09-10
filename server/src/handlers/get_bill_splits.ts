import { db } from '../db';
import { billSplitsTable, billSplitParticipantsTable } from '../db/schema';
import { type BillSplit } from '../schema';
import { eq, or } from 'drizzle-orm';

export async function getBillSplits(userId: number): Promise<BillSplit[]> {
  try {
    // Query for bill splits where user is either creator or participant
    const createdSplitsQuery = db.select()
      .from(billSplitsTable)
      .where(eq(billSplitsTable.creator_user_id, userId));

    const participantSplitsQuery = db.select({
      id: billSplitsTable.id,
      creator_user_id: billSplitsTable.creator_user_id,
      title: billSplitsTable.title,
      total_amount: billSplitsTable.total_amount,
      description: billSplitsTable.description,
      created_at: billSplitsTable.created_at,
      updated_at: billSplitsTable.updated_at
    })
      .from(billSplitsTable)
      .innerJoin(billSplitParticipantsTable, eq(billSplitsTable.id, billSplitParticipantsTable.bill_split_id))
      .where(eq(billSplitParticipantsTable.user_id, userId));

    // Execute both queries
    const [createdSplits, participantSplits] = await Promise.all([
      createdSplitsQuery.execute(),
      participantSplitsQuery.execute()
    ]);

    // Combine results and remove duplicates (in case user is both creator and participant)
    const allSplitsMap = new Map<number, BillSplit>();

    // Add created splits
    createdSplits.forEach(split => {
      allSplitsMap.set(split.id, {
        ...split,
        total_amount: parseFloat(split.total_amount),
        created_at: split.created_at,
        updated_at: split.updated_at
      });
    });

    // Add participant splits (will not overwrite if already exists)
    participantSplits.forEach(split => {
      if (!allSplitsMap.has(split.id)) {
        allSplitsMap.set(split.id, {
          ...split,
          total_amount: parseFloat(split.total_amount),
          created_at: split.created_at,
          updated_at: split.updated_at
        });
      }
    });

    // Convert map to array and sort by created_at descending (newest first)
    const result = Array.from(allSplitsMap.values()).sort((a, b) => 
      b.created_at.getTime() - a.created_at.getTime()
    );

    return result;
  } catch (error) {
    console.error('Failed to get bill splits:', error);
    throw error;
  }
}