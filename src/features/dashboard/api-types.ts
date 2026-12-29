export type ApiNumericValue = number | string | null;

export type ApiSummaryResponse = {
  totalValues?: {
    totalExpenses?: ApiNumericValue;
    realizedExpenses?: ApiNumericValue;
    forecastExpenses?: ApiNumericValue;
    paidFixedCosts?: ApiNumericValue;
    pendingFixedCosts?: ApiNumericValue;
    totalInvestments?: ApiNumericValue;
    investedPosition?: ApiNumericValue;
    totalDeposits?: ApiNumericValue;
    balance?: ApiNumericValue;
    projectedBalance?: ApiNumericValue;
  };
  topCategories?: Array<{
    category?: string;
    percent?: number;
    value?: ApiNumericValue;
  }>;
};

export type ApiFixedCostItem = {
  id: string;
  userId: string;
  name: string;
  defaultAmount: ApiNumericValue;
  recurrence: string;
  startDate: string;
  endDate: string | null;
  paymentType?: string;
  paymentMethod?: string;
  category?: string;
  dueDay: number;
  isActive: boolean;
  monthly?: {
    id: string | null;
    competence: string;
    dueDate?: string;
    status: "PAID" | "PENDING";
    amount: ApiNumericValue;
    paidAt: string | null;
    transactionId?: string | null;
  };
};

export type CreateFixedCostPayload = {
  name: string;
  defaultAmount: string;
  recurrence: "MONTHLY" | "BIMONTHLY" | "QUARTERLY" | "YEARLY";
  startDate: string;
  endDate?: string | null;
  paymentMethod?: string;
  category?: string;
  dueDay: number;
  isActive?: boolean;
};

export type UpdateFixedCostPayload = {
  name?: string;
  defaultAmount?: string;
  paymentMethod?: string;
  category?: string;
  dueDay?: number;
  isActive?: boolean;
  endDate?: string | null;
  confirmEndDateChange?: boolean;
};

export type ApiFixedCostsResponse = {
  data?: ApiFixedCostItem[];
};

export type ApiTransaction = {
  id: string;
  name: string;
  type: "DEPOSIT" | "EXPENSE" | "INVESTMENT";
  amount: ApiNumericValue;
  withdrawal?: "DEPOSIT" | "INVESTMENT" | null;
  isFixed?: boolean | null;
  category: string;
  paymentMethod: string;
  paymentStatus?: "PAID" | "PENDING";
  paidAt?: string | null;
  installments?: number | null;
  installmentInfo?: string | null;
  installmentGroupId?: string | null;
  nameCard?: string | null;
  cardId?: string | null;
  Date: string;
};

export type ApiInstallmentGroupSummary = {
  name: string;
  totalAmount: string;
  startDate: string;
  installments: number;
  paidInstallments?: number;
  paymentMethod: "CREDIT_CARD" | "PIX";
  cardId: string | null;
  cardName: string | null;
};

export type ApiTransactionsResponse = {
  transactions?: ApiTransaction[];
  totalPages?: number;
  currentPage?: number;
  pageSize?: number;
};

export type ApiCardAggregateResponse = {
  topCredcards?: Array<{
    card: string;
    valorTotalMes: ApiNumericValue;
    valorTotalTodosMesesRestantes: ApiNumericValue;
    valorParceladoMes: ApiNumericValue;
  }>;
};

export type ApiCardItem = {
  id: string;
  name: string;
  invoiceDate: string;
  limitBalance: ApiNumericValue;
  invoicePayment: string;
  userId: string;
  createdAt?: string;
  updatedAt?: string;
};

export type ApiCardsResponse = {
  data?: ApiCardItem[];
};

export type CreateCardPayload = {
  name: string;
  invoiceDate: string;
  limitBalance: string;
  invoicePayment: string;
};

export type ApiDashboardMonthlyResponse = {
  summary: ApiSummaryResponse;
  fixedCosts: ApiFixedCostsResponse;
  transactions: ApiTransaction[];
  creditCard: ApiCardAggregateResponse;
};
