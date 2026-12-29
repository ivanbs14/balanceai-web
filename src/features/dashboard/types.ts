export type MonthId = string;

export type CurrencyAmount = number;

export type FixedCostStatus = "paid" | "pending";
export type InstallmentGroupPaymentMethod = "CREDIT_CARD" | "PIX";

export type InstallmentGroupEditSeed = {
  transactionId: string;
  name: string;
  totalAmount: CurrencyAmount;
  startDate: string;
  installments: number;
  paidInstallments: number;
  paymentMethod: InstallmentGroupPaymentMethod;
  cardId: string | null;
  cardName: string | null;
};

export type InstallmentGroupEditAnchor = Pick<InstallmentGroupEditSeed, "transactionId">;

export type RecurringFixedCostEditSeed = {
  fixedCostId: string;
  name: string;
  amount: CurrencyAmount;
  dueDay: number | null;
  competence: string | null;
  paymentStatus: FixedCostStatus;
  category: string;
  paymentMethod: string;
  isActive: boolean;
  startDate: string;
  endDate: string | null;
};

export type SummaryMetrics = {
  totalExpenses: CurrencyAmount;
  forecastExpenses: CurrencyAmount;
  investedPosition: CurrencyAmount;
  balance: CurrencyAmount;
};

export type FixedCostItem = {
  id: string;
  name: string;
  paymentType: string;
  category: string;
  dueDay: number;
  status: FixedCostStatus;
  amount: CurrencyAmount;
  monthlyId: string | null;
  competence: string;
};

export type CreditCardItem = {
  id: string;
  cardName: string;
  description: string;
  statementMonthLabel: string;
  installmentCurrent: number;
  installmentTotal: number;
  canDeletePendingInstallments: boolean;
  installmentGroupEdit: InstallmentGroupEditAnchor | null;
  amount: CurrencyAmount;
};

export type MonthlyExpenseItem = {
  id: string;
  sourceType: "transaction" | "fixed-cost";
  sourceId: string;
  name: string;
  category: string;
  isFixed: boolean;
  paymentType: string;
  recurrenceLabel: string | null;
  recurrenceEndLabel: string | null;
  dueDay: number | null;
  paymentStatus: FixedCostStatus;
  competence: string | null;
  isInstallmentGroupTransaction: boolean;
  canEditSimpleTransaction: boolean;
  canManageRecurring: boolean;
  installmentGroupEdit: InstallmentGroupEditAnchor | null;
  recurringEdit: RecurringFixedCostEditSeed | null;
  amount: CurrencyAmount;
};

export type BreakdownItem = {
  id: string;
  label: string;
  amount: CurrencyAmount;
};

export type IncomeTransactionItem = {
  id: string;
  name: string;
  date: string;
  paymentMethod: string;
  amount: CurrencyAmount;
};

export type CategorySpendItem = {
  id: string;
  label: string;
  amount: CurrencyAmount;
  colorClassName: string;
};

export type CardSpendItem = {
  id: string;
  label: string;
  monthAmount: CurrencyAmount;
  totalAmount: CurrencyAmount;
  colorClassName: string;
};

export type DashboardMonthData = {
  id: MonthId;
  label: string;
  summary: SummaryMetrics;
  fixedCosts: FixedCostItem[];
  creditCard: CreditCardItem[];
  income: BreakdownItem[];
  expenses: BreakdownItem[];
  investments: BreakdownItem[];
  cardSpending: CardSpendItem[];
  categories: CategorySpendItem[];
};

export type Contribution = {
  id: string;
  date: string;
  amount: number;
  status?: "PAID" | "PENDING";
  installment: boolean;
  linked: boolean;
};

export type DashboardViewModel = {
  contributions: Map<string, Contribution[]>;
  investmentsVerified: boolean;
  monthId: MonthId;
  monthLabel: string;
  summary: SummaryMetrics;
  monthlyExpenses: MonthlyExpenseItem[];
  creditCard: CreditCardItem[];
  income: BreakdownItem[];
  incomeTransactions: IncomeTransactionItem[];
  expenses: BreakdownItem[];
  investments: BreakdownItem[];
  cardSpending: CardSpendItem[];
  categories: CategorySpendItem[];
};
