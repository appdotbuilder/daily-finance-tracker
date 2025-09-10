import { serial, text, pgTable, timestamp, numeric, integer, boolean, date, pgEnum } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enums
export const accountTypeEnum = pgEnum('account_type', ['checking', 'savings', 'credit_card', 'cash', 'investment', 'loan']);
export const transactionTypeEnum = pgEnum('transaction_type', ['income', 'expense', 'transfer']);
export const categoryTypeEnum = pgEnum('category_type', ['food', 'transport', 'bills', 'entertainment', 'shopping', 'healthcare', 'education', 'salary', 'freelance', 'investment_income', 'other']);
export const reminderStatusEnum = pgEnum('reminder_status', ['pending', 'completed', 'overdue']);
export const splitStatusEnum = pgEnum('split_status', ['pending', 'accepted', 'rejected', 'paid']);
export const periodEnum = pgEnum('period', ['weekly', 'monthly', 'yearly']);
export const recurrenceIntervalEnum = pgEnum('recurrence_interval', ['weekly', 'monthly', 'yearly']);

// Users table
export const usersTable = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Accounts table
export const accountsTable = pgTable('accounts', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull().references(() => usersTable.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  account_type: accountTypeEnum('account_type').notNull(),
  balance: numeric('balance', { precision: 15, scale: 2 }).notNull().default('0'),
  currency: text('currency').notNull().default('USD'),
  is_active: boolean('is_active').notNull().default(true),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Transactions table
export const transactionsTable = pgTable('transactions', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull().references(() => usersTable.id, { onDelete: 'cascade' }),
  account_id: integer('account_id').notNull().references(() => accountsTable.id, { onDelete: 'cascade' }),
  amount: numeric('amount', { precision: 15, scale: 2 }).notNull(),
  transaction_type: transactionTypeEnum('transaction_type').notNull(),
  category: categoryTypeEnum('category').notNull(),
  description: text('description'),
  transaction_date: timestamp('transaction_date').defaultNow().notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Budgets table
export const budgetsTable = pgTable('budgets', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull().references(() => usersTable.id, { onDelete: 'cascade' }),
  category: categoryTypeEnum('category').notNull(),
  amount_limit: numeric('amount_limit', { precision: 15, scale: 2 }).notNull(),
  period: periodEnum('period').notNull(),
  start_date: date('start_date').notNull(),
  end_date: date('end_date').notNull(),
  is_active: boolean('is_active').notNull().default(true),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Bill reminders table
export const billRemindersTable = pgTable('bill_reminders', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull().references(() => usersTable.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description'),
  amount: numeric('amount', { precision: 15, scale: 2 }).notNull(),
  due_date: timestamp('due_date').notNull(),
  category: categoryTypeEnum('category').notNull(),
  status: reminderStatusEnum('status').notNull().default('pending'),
  is_recurring: boolean('is_recurring').notNull().default(false),
  recurrence_interval: recurrenceIntervalEnum('recurrence_interval'),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Bill splits table
export const billSplitsTable = pgTable('bill_splits', {
  id: serial('id').primaryKey(),
  creator_user_id: integer('creator_user_id').notNull().references(() => usersTable.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  total_amount: numeric('total_amount', { precision: 15, scale: 2 }).notNull(),
  description: text('description'),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Bill split participants table
export const billSplitParticipantsTable = pgTable('bill_split_participants', {
  id: serial('id').primaryKey(),
  bill_split_id: integer('bill_split_id').notNull().references(() => billSplitsTable.id, { onDelete: 'cascade' }),
  user_id: integer('user_id').notNull().references(() => usersTable.id, { onDelete: 'cascade' }),
  amount_owed: numeric('amount_owed', { precision: 15, scale: 2 }).notNull(),
  status: splitStatusEnum('status').notNull().default('pending'),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(usersTable, ({ many }) => ({
  accounts: many(accountsTable),
  transactions: many(transactionsTable),
  budgets: many(budgetsTable),
  billReminders: many(billRemindersTable),
  createdBillSplits: many(billSplitsTable),
  billSplitParticipations: many(billSplitParticipantsTable),
}));

export const accountsRelations = relations(accountsTable, ({ one, many }) => ({
  user: one(usersTable, {
    fields: [accountsTable.user_id],
    references: [usersTable.id],
  }),
  transactions: many(transactionsTable),
}));

export const transactionsRelations = relations(transactionsTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [transactionsTable.user_id],
    references: [usersTable.id],
  }),
  account: one(accountsTable, {
    fields: [transactionsTable.account_id],
    references: [accountsTable.id],
  }),
}));

export const budgetsRelations = relations(budgetsTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [budgetsTable.user_id],
    references: [usersTable.id],
  }),
}));

export const billRemindersRelations = relations(billRemindersTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [billRemindersTable.user_id],
    references: [usersTable.id],
  }),
}));

export const billSplitsRelations = relations(billSplitsTable, ({ one, many }) => ({
  creator: one(usersTable, {
    fields: [billSplitsTable.creator_user_id],
    references: [usersTable.id],
  }),
  participants: many(billSplitParticipantsTable),
}));

export const billSplitParticipantsRelations = relations(billSplitParticipantsTable, ({ one }) => ({
  billSplit: one(billSplitsTable, {
    fields: [billSplitParticipantsTable.bill_split_id],
    references: [billSplitsTable.id],
  }),
  user: one(usersTable, {
    fields: [billSplitParticipantsTable.user_id],
    references: [usersTable.id],
  }),
}));

// Export all tables for proper query building
export const tables = {
  users: usersTable,
  accounts: accountsTable,
  transactions: transactionsTable,
  budgets: budgetsTable,
  billReminders: billRemindersTable,
  billSplits: billSplitsTable,
  billSplitParticipants: billSplitParticipantsTable,
};