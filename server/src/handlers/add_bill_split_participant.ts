import { type CreateBillSplitParticipantInput, type BillSplitParticipant } from '../schema';

export async function addBillSplitParticipant(input: CreateBillSplitParticipantInput): Promise<BillSplitParticipant> {
    // This is a placeholder declaration! Real code should be implemented here.
    // The goal of this handler is adding a participant to an existing bill split.
    // Should validate that the bill split exists and the user is not already a participant.
    return Promise.resolve({
        id: 0, // Placeholder ID
        bill_split_id: input.bill_split_id,
        user_id: input.user_id,
        amount_owed: input.amount_owed,
        status: input.status || 'pending',
        created_at: new Date(),
        updated_at: new Date()
    } as BillSplitParticipant);
}