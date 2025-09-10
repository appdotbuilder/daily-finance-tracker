import { initTRPC } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';
import { z } from 'zod';

// Import schemas
import {
  createAccountInputSchema,
  updateAccountInputSchema,
  createTransactionInputSchema,
  updateTransactionInputSchema,
  createBudgetInputSchema,
  updateBudgetInputSchema,
  createBillReminderInputSchema,
  updateBillReminderInputSchema,
  createBillSplitInputSchema,
  createBillSplitParticipantInputSchema,
  updateBillSplitParticipantInputSchema,
  financialReportInputSchema,
  categoryTypeEnum
} from './schema';

// Import handlers
import { createUser } from './handlers/create_user';
import { getUser } from './handlers/get_user';
import { createAccount } from './handlers/create_account';
import { getAccounts } from './handlers/get_accounts';
import { updateAccount } from './handlers/update_account';
import { createTransaction } from './handlers/create_transaction';
import { getTransactions } from './handlers/get_transactions';
import { updateTransaction } from './handlers/update_transaction';
import { createBudget } from './handlers/create_budget';
import { getBudgets } from './handlers/get_budgets';
import { updateBudget } from './handlers/update_budget';
import { createBillReminder } from './handlers/create_bill_reminder';
import { getBillReminders } from './handlers/get_bill_reminders';
import { updateBillReminder } from './handlers/update_bill_reminder';
import { createBillSplit } from './handlers/create_bill_split';
import { getBillSplits } from './handlers/get_bill_splits';
import { addBillSplitParticipant } from './handlers/add_bill_split_participant';
import { updateBillSplitParticipant } from './handlers/update_bill_split_participant';
import { generateFinancialReport } from './handlers/generate_financial_report';
import { getBudgetStatus } from './handlers/get_budget_status';

const t = initTRPC.create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const router = t.router;

const appRouter = router({
  // Health check
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),

  // User management
  createUser: publicProcedure
    .input(z.object({ email: z.string().email(), name: z.string() }))
    .mutation(({ input }) => createUser(input)),
  
  getUser: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getUser(input.userId)),

  // Account management
  createAccount: publicProcedure
    .input(createAccountInputSchema)
    .mutation(({ input }) => createAccount(input)),
  
  getAccounts: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getAccounts(input.userId)),
  
  updateAccount: publicProcedure
    .input(updateAccountInputSchema)
    .mutation(({ input }) => updateAccount(input)),

  // Transaction management
  createTransaction: publicProcedure
    .input(createTransactionInputSchema)
    .mutation(({ input }) => createTransaction(input)),
  
  getTransactions: publicProcedure
    .input(z.object({ userId: z.number(), accountId: z.number().optional() }))
    .query(({ input }) => getTransactions(input.userId, input.accountId)),
  
  updateTransaction: publicProcedure
    .input(updateTransactionInputSchema)
    .mutation(({ input }) => updateTransaction(input)),

  // Budget management
  createBudget: publicProcedure
    .input(createBudgetInputSchema)
    .mutation(({ input }) => createBudget(input)),
  
  getBudgets: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getBudgets(input.userId)),
  
  updateBudget: publicProcedure
    .input(updateBudgetInputSchema)
    .mutation(({ input }) => updateBudget(input)),
  
  getBudgetStatus: publicProcedure
    .input(z.object({ userId: z.number(), category: categoryTypeEnum.optional() }))
    .query(({ input }) => getBudgetStatus(input.userId, input.category)),

  // Bill reminder management
  createBillReminder: publicProcedure
    .input(createBillReminderInputSchema)
    .mutation(({ input }) => createBillReminder(input)),
  
  getBillReminders: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getBillReminders(input.userId)),
  
  updateBillReminder: publicProcedure
    .input(updateBillReminderInputSchema)
    .mutation(({ input }) => updateBillReminder(input)),

  // Bill split management
  createBillSplit: publicProcedure
    .input(createBillSplitInputSchema)
    .mutation(({ input }) => createBillSplit(input)),
  
  getBillSplits: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getBillSplits(input.userId)),
  
  addBillSplitParticipant: publicProcedure
    .input(createBillSplitParticipantInputSchema)
    .mutation(({ input }) => addBillSplitParticipant(input)),
  
  updateBillSplitParticipant: publicProcedure
    .input(updateBillSplitParticipantInputSchema)
    .mutation(({ input }) => updateBillSplitParticipant(input)),

  // Financial reporting
  generateFinancialReport: publicProcedure
    .input(financialReportInputSchema)
    .query(({ input }) => generateFinancialReport(input)),
});

export type AppRouter = typeof appRouter;

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext() {
      return {};
    },
  });
  server.listen(port);
  console.log(`TRPC server listening at port: ${port}`);
}

start();