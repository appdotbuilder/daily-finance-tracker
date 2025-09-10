import { z } from 'zod';

// Enums
export const accountTypeEnum = z.enum(['checking', 'savings', 'credit_card', 'cash', 'investment', 'loan']);
export const transactionTypeEnum = z.enum(['income', 'expense', 'transfer']);
export const categoryTypeEnum = z.enum(['food', 'transport', 'bills', 'entertainment', 'shopping', 'healthcare', 'education', 'salary', 'freelance', 'investment_income', 'other']);
export const reminderStatusEnum = z.enum(['pending', 'completed', 'overdue']);
export const splitStatusEnum = z.enum(['pending', 'accepted', 'rejected', 'paid']);

export type AccountType = z.infer<typeof accountTypeEnum>;
export type TransactionType = z.infer<typeof transactionTypeEnum>;
export type CategoryType = z.infer<typeof categoryTypeEnum>;
export type ReminderStatus = z.infer<typeof reminderStatusEnum>;
export type SplitStatus = z.infer<typeof splitStatusEnum>;

// User schema
export const userSchema = z.object({
  id: z.number(),
  email: z.string().email(),
  name: z.string(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type User = z.infer<typeof userSchema>;

// Account schemas
export const accountSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  name: z.string(),
  account_type: accountTypeEnum,
  balance: z.number(),
  currency: z.string().default('USD'),
  is_active: z.boolean(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Account = z.infer<typeof accountSchema>;

export const createAccountInputSchema = z.object({
  user_id: z.number(),
  name: z.string().min(1),
  account_type: accountTypeEnum,
  balance: z.number().default(0),
  currency: z.string().default('USD'),
  is_active: z.boolean().default(true)
});

export type CreateAccountInput = z.infer<typeof createAccountInputSchema>;

export const updateAccountInputSchema = z.object({
  id: z.number(),
  name: z.string().min(1).optional(),
  balance: z.number().optional(),
  currency: z.string().optional(),
  is_active: z.boolean().optional()
});

export type UpdateAccountInput = z.infer<typeof updateAccountInputSchema>;

// Transaction schemas
export const transactionSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  account_id: z.number(),
  amount: z.number(),
  transaction_type: transactionTypeEnum,
  category: categoryTypeEnum,
  description: z.string().nullable(),
  transaction_date: z.coerce.date(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Transaction = z.infer<typeof transactionSchema>;

export const createTransactionInputSchema = z.object({
  user_id: z.number(),
  account_id: z.number(),
  amount: z.number(),
  transaction_type: transactionTypeEnum,
  category: categoryTypeEnum,
  description: z.string().nullable().optional(),
  transaction_date: z.coerce.date().optional()
});

export type CreateTransactionInput = z.infer<typeof createTransactionInputSchema>;

export const updateTransactionInputSchema = z.object({
  id: z.number(),
  amount: z.number().optional(),
  transaction_type: transactionTypeEnum.optional(),
  category: categoryTypeEnum.optional(),
  description: z.string().nullable().optional(),
  transaction_date: z.coerce.date().optional()
});

export type UpdateTransactionInput = z.infer<typeof updateTransactionInputSchema>;

// Budget schemas
export const budgetSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  category: categoryTypeEnum,
  amount_limit: z.number().positive(),
  period: z.enum(['weekly', 'monthly', 'yearly']),
  start_date: z.coerce.date(),
  end_date: z.coerce.date(),
  is_active: z.boolean(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Budget = z.infer<typeof budgetSchema>;

export const createBudgetInputSchema = z.object({
  user_id: z.number(),
  category: categoryTypeEnum,
  amount_limit: z.number().positive(),
  period: z.enum(['weekly', 'monthly', 'yearly']),
  start_date: z.coerce.date(),
  end_date: z.coerce.date(),
  is_active: z.boolean().default(true)
});

export type CreateBudgetInput = z.infer<typeof createBudgetInputSchema>;

export const updateBudgetInputSchema = z.object({
  id: z.number(),
  amount_limit: z.number().positive().optional(),
  period: z.enum(['weekly', 'monthly', 'yearly']).optional(),
  start_date: z.coerce.date().optional(),
  end_date: z.coerce.date().optional(),
  is_active: z.boolean().optional()
});

export type UpdateBudgetInput = z.infer<typeof updateBudgetInputSchema>;

// Bill reminder schemas
export const billReminderSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  title: z.string(),
  description: z.string().nullable(),
  amount: z.number().positive(),
  due_date: z.coerce.date(),
  category: categoryTypeEnum,
  status: reminderStatusEnum,
  is_recurring: z.boolean(),
  recurrence_interval: z.enum(['weekly', 'monthly', 'yearly']).nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type BillReminder = z.infer<typeof billReminderSchema>;

export const createBillReminderInputSchema = z.object({
  user_id: z.number(),
  title: z.string().min(1),
  description: z.string().nullable().optional(),
  amount: z.number().positive(),
  due_date: z.coerce.date(),
  category: categoryTypeEnum,
  is_recurring: z.boolean().default(false),
  recurrence_interval: z.enum(['weekly', 'monthly', 'yearly']).nullable().optional()
});

export type CreateBillReminderInput = z.infer<typeof createBillReminderInputSchema>;

export const updateBillReminderInputSchema = z.object({
  id: z.number(),
  title: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  amount: z.number().positive().optional(),
  due_date: z.coerce.date().optional(),
  category: categoryTypeEnum.optional(),
  status: reminderStatusEnum.optional(),
  is_recurring: z.boolean().optional(),
  recurrence_interval: z.enum(['weekly', 'monthly', 'yearly']).nullable().optional()
});

export type UpdateBillReminderInput = z.infer<typeof updateBillReminderInputSchema>;

// Bill split schemas
export const billSplitSchema = z.object({
  id: z.number(),
  creator_user_id: z.number(),
  title: z.string(),
  total_amount: z.number().positive(),
  description: z.string().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type BillSplit = z.infer<typeof billSplitSchema>;

export const createBillSplitInputSchema = z.object({
  creator_user_id: z.number(),
  title: z.string().min(1),
  total_amount: z.number().positive(),
  description: z.string().nullable().optional()
});

export type CreateBillSplitInput = z.infer<typeof createBillSplitInputSchema>;

// Bill split participant schemas
export const billSplitParticipantSchema = z.object({
  id: z.number(),
  bill_split_id: z.number(),
  user_id: z.number(),
  amount_owed: z.number().positive(),
  status: splitStatusEnum,
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type BillSplitParticipant = z.infer<typeof billSplitParticipantSchema>;

export const createBillSplitParticipantInputSchema = z.object({
  bill_split_id: z.number(),
  user_id: z.number(),
  amount_owed: z.number().positive(),
  status: splitStatusEnum.default('pending')
});

export type CreateBillSplitParticipantInput = z.infer<typeof createBillSplitParticipantInputSchema>;

export const updateBillSplitParticipantInputSchema = z.object({
  id: z.number(),
  amount_owed: z.number().positive().optional(),
  status: splitStatusEnum.optional()
});

export type UpdateBillSplitParticipantInput = z.infer<typeof updateBillSplitParticipantInputSchema>;

// Report schemas for financial summaries
export const financialReportInputSchema = z.object({
  user_id: z.number(),
  start_date: z.coerce.date(),
  end_date: z.coerce.date(),
  category: categoryTypeEnum.optional(),
  account_id: z.number().optional()
});

export type FinancialReportInput = z.infer<typeof financialReportInputSchema>;

export const financialSummarySchema = z.object({
  total_income: z.number(),
  total_expenses: z.number(),
  net_amount: z.number(),
  transactions_count: z.number().int(),
  category_breakdown: z.array(z.object({
    category: categoryTypeEnum,
    amount: z.number(),
    count: z.number().int()
  }))
});

export type FinancialSummary = z.infer<typeof financialSummarySchema>;