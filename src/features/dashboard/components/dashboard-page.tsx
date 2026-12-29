"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  BadgeDollarSign,
  Bolt,
  CreditCard,
  FunnelPlus,
  Landmark,
  List,
  LocateFixed,
  Pencil,
  QrCode,
  Ticket,
  Trash2,
  Wallet,
} from "lucide-react";
import {
  DashboardApiError,
  deleteTransation,
  getDashboardApiPayload,
  getInstallmentGroupSummary,
  getTransactionsByCard,
  updateFixedCost,
  updateFixedCostMonthlyStatus,
  updateInstallmentGroup,
  updateTransation,
  updateTransationPaymentStatus,
} from "../api";
import type { ApiTransaction } from "../api-types";
import {
  createEmptyDashboardViewModel,
  mapDashboardViewModel,
} from "../mappers";
import type {
  BreakdownItem,
  CreditCardItem,
  DashboardViewModel,
  IncomeTransactionItem,
  InstallmentGroupEditAnchor,
  InstallmentGroupEditSeed,
  MonthlyExpenseItem,
  MonthId,
  RecurringFixedCostEditSeed,
} from "../types";
import { InvestmentDetails } from "./investment-details";
import { BreakdownListCard } from "./breakdown-list-card";
import { AccordionCard } from "./accordion-card";
import { AddCardModal } from "./add-card-modal";
import { AddIncomeModal } from "./add-income-modal";
import { AddInvestmentModal } from "./add-investment-modal";
import { AddMonthlyExpenseModal } from "./add-monthly-expense-modal";
import { CardOpenTransactionsModal } from "./card-open-transactions-modal";
import { CardSpendCard } from "./card-spend-card";
import { CategoryCard } from "./category-card";
import { DeleteTransactionModal } from "./delete-transaction-modal";
import { DashboardShell } from "./dashboard-shell";
import { EditInstallmentGroupModal } from "./edit-installment-group-modal";
import { EditRecurringFixedCostModal } from "./edit-recurring-fixed-cost-modal";
import { EditTransactionModal } from "./edit-transaction-modal";
import { IncomeTransactionsModal } from "./income-transactions-modal";
import { LedgerTableCard } from "./ledger-table-card";
import { MonthlySummary } from "./monthly-summary";
import { MonthSelector } from "./month-selector";

function formatCurrency(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

function formatCurrencyWithoutSymbol(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function sumAmounts<T extends { amount: number }>(items: T[]) {
  return items.reduce((total, item) => total + item.amount, 0);
}

function getCurrentMonthId() {
  const now = new Date();
  const month = `${now.getMonth() + 1}`.padStart(2, "0");

  return `${now.getFullYear()}-${month}`;
}

function getCurrentYear() {
  return new Date().getFullYear();
}

function buildMonthId(year: number, monthNumber: number) {
  return `${year}-${`${monthNumber}`.padStart(2, "0")}`;
}

function getYearFromMonthId(monthId: MonthId) {
  return Number.parseInt(monthId.slice(0, 4), 10);
}

function toBreakdownRows(items: BreakdownItem[]) {
  return items.map((item) => ({
    id: item.id,
    label: item.label,
    amount: formatCurrency(item.amount),
  }));
}

function formatMonthLabel(monthId: MonthId, includeYear = true) {
  const [year, month] = monthId.split("-");
  const parsedYear = Number.parseInt(year, 10);
  const parsedMonth = Number.parseInt(month, 10) - 1;

  if (!Number.isFinite(parsedYear) || !Number.isFinite(parsedMonth)) {
    return monthId;
  }

  const label = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    ...(includeYear ? { year: "numeric" } : {}),
  }).format(new Date(parsedYear, parsedMonth, 1));

  return label.charAt(0).toUpperCase() + label.slice(1);
}

function buildYearRange(centerYear: number, yearsBefore = 2, yearsAfter = 3) {
  return Array.from(
    { length: yearsBefore + yearsAfter + 1 },
    (_, index) => centerYear - yearsBefore + index,
  );
}

function getMonthNumberFromMonthId(monthId: MonthId) {
  return Number.parseInt(monthId.slice(5, 7), 10);
}

function isTransactionInMonthId(transactionDate: string, monthId: MonthId) {
  const normalizedTransactionDate = transactionDate.trim();

  // Check rápido para strings já em formato YYYY-MM
  if (/^\d{4}-\d{2}/.test(normalizedTransactionDate)) {
    return normalizedTransactionDate.slice(0, 7) === monthId;
  }

  const parsedDate = new Date(transactionDate);
  if (Number.isNaN(parsedDate.getTime())) return false;
  return `${parsedDate.getUTCFullYear()}-${String(parsedDate.getUTCMonth() + 1).padStart(2, "0")}` === monthId;
}

function resolveMonthIdForYear(params: {
  year: number;
  preferredMonthId: MonthId | null;
  fallbackMonthId: MonthId;
}) {
  const { year, preferredMonthId, fallbackMonthId } = params;
  const preferredMonthNumber = preferredMonthId
    ? getMonthNumberFromMonthId(preferredMonthId)
    : getMonthNumberFromMonthId(fallbackMonthId);

  return buildMonthId(year, preferredMonthNumber);
}

function buildMonthOptionsForYear(year: number) {
  return Array.from({ length: 12 }, (_, index) => {
    const monthId = buildMonthId(year, index + 1);

    return {
      id: monthId,
      label: formatMonthLabel(monthId, false),
      disabled: false,
    };
  });
}

type DashboardPageProps = {
  userId: string;
  accountActions: ReactNode;
};

type FixedFilter = "all" | "fixed" | "not-fixed";

type PendingDeleteTransaction = {
  id: string;
  label: string;
  kind: "transaction" | "fixed-cost";
  isInstallmentGroupTransaction: boolean;
};

type PendingEditTransaction = {
  id: string;
  name: string;
  amount: number;
};

type PendingEditInstallmentGroup = InstallmentGroupEditSeed;
type PendingEditRecurringFixedCost = RecurringFixedCostEditSeed;

type OpenCardTransactionsState = {
  cardName: string;
  scopeLabel: string;
  transactions: ApiTransaction[];
  isLoading: boolean;
  errorMessage: string | null;
};

export function DashboardPage({ userId, accountActions }: DashboardPageProps) {
  const currentMonthId = useMemo(() => getCurrentMonthId(), []);
  const currentYear = useMemo(() => getCurrentYear(), []);
  const initialMonthId = useMemo(() => currentMonthId, [currentMonthId]);
  const yearOptions = useMemo(() => buildYearRange(currentYear), [currentYear]);
  const [activeYear, setActiveYear] = useState<number>(
    initialMonthId ? getYearFromMonthId(initialMonthId) : currentYear,
  );
  const [activeMonthId, setActiveMonthId] = useState<MonthId | null>(initialMonthId);
  const monthOptions = useMemo(() => buildMonthOptionsForYear(activeYear), [activeYear]);
  const [dashboardData, setDashboardData] = useState<DashboardViewModel>(() =>
    createEmptyDashboardViewModel(initialMonthId ?? buildMonthId(currentYear, 1)),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [fixedFilter, setFixedFilter] = useState<FixedFilter>("all");
  const [updatingTransactionIds, setUpdatingTransactionIds] = useState<string[]>([]);
  const [editingTransactionIds, setEditingTransactionIds] = useState<string[]>([]);
  const [deletingTransactionIds, setDeletingTransactionIds] = useState<string[]>([]);
  const [pendingDeleteTransaction, setPendingDeleteTransaction] =
    useState<PendingDeleteTransaction | null>(null);
  const [pendingEditTransaction, setPendingEditTransaction] =
    useState<PendingEditTransaction | null>(null);
  const [pendingEditInstallmentGroup, setPendingEditInstallmentGroup] =
    useState<PendingEditInstallmentGroup | null>(null);
  const [loadingInstallmentGroupId, setLoadingInstallmentGroupId] = useState<string | null>(null);
  const [installmentGroupLoadError, setInstallmentGroupLoadError] = useState<string | null>(null);
  const [failedInstallmentGroupRequest, setFailedInstallmentGroupRequest] =
    useState<{ group: InstallmentGroupEditAnchor; closeCardOnSuccess: boolean } | null>(null);
  const installmentGroupRequestId = useRef(0);
  const [pendingEditRecurringFixedCost, setPendingEditRecurringFixedCost] =
    useState<PendingEditRecurringFixedCost | null>(null);
  const [cardSuccessMessage, setCardSuccessMessage] = useState<string | null>(null);
  const [isAddCardModalOpen, setIsAddCardModalOpen] = useState(false);
  const [isAddIncomeModalOpen, setIsAddIncomeModalOpen] = useState(false);
  const [isIncomeTransactionsModalOpen, setIsIncomeTransactionsModalOpen] = useState(false);
  const [investmentName, setInvestmentName] = useState<string | null>(null);
  const [isAddInvestmentModalOpen, setIsAddInvestmentModalOpen] = useState(false);
  const [isAddMonthlyExpenseModalOpen, setIsAddMonthlyExpenseModalOpen] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [openCardTransactionsState, setOpenCardTransactionsState] =
    useState<OpenCardTransactionsState | null>(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 639px)");

    const syncViewport = () => {
      setIsMobileViewport(mediaQuery.matches);
    };

    syncViewport();
    mediaQuery.addEventListener("change", syncViewport);

    return () => {
      mediaQuery.removeEventListener("change", syncViewport);
    };
  }, []);

  useEffect(() => {
    if (!activeMonthId) {
      return;
    }

    let isMounted = true;

    getDashboardApiPayload(userId, activeMonthId)
      .then((payload) => {
        if (!isMounted) {
          return;
        }

        const data = mapDashboardViewModel({
          monthId: activeMonthId,
          ...payload,
        });
        setDashboardData(data);
        setInvestmentName(name => name && data.contributions.has(name) ? name : null);
      })
      .catch((error) => {
        if (!isMounted) {
          return;
        }

        setInvestmentName(null);
        setDashboardData(createEmptyDashboardViewModel(activeMonthId));
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Nao foi possivel carregar os dados do dashboard.",
        );
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [activeMonthId, reloadToken, userId]);

  function handleMonthChange(monthId: MonthId) {
    setIsLoading(true);
    setErrorMessage(null);
    setActiveYear(getYearFromMonthId(monthId));
    setInvestmentName(null);
    setActiveMonthId(monthId);
    setFixedFilter("all");
  }

  function handleYearChange(year: number) {
    const preferredMonthId = year === currentYear ? currentMonthId : activeMonthId;
    const nextMonthId = resolveMonthIdForYear({
      year,
      preferredMonthId,
      fallbackMonthId: currentMonthId,
    });

    setActiveYear(year);
    setInvestmentName(null);
    setActiveMonthId(nextMonthId);
    setErrorMessage(null);
    setFixedFilter("all");
    setIsLoading(true);
  }

  const monthlyExpenses = dashboardData.monthlyExpenses;
  const monthlyExpensesCountLabel =
    monthlyExpenses.length === 1 ? "1 ITEM" : `${monthlyExpenses.length} ITENS`;
  const creditCardCountLabel =
    dashboardData.creditCard.length === 1
      ? "1 ITEM"
      : `${dashboardData.creditCard.length} ITENS`;
  const filteredMonthlyExpenses = monthlyExpenses.filter((item) => {
    if (fixedFilter === "fixed") {
      return item.isFixed;
    }

    if (fixedFilter === "not-fixed") {
      return !item.isFixed;
    }

    return true;
  });
  const hasDashboardData =
    monthlyExpenses.length > 0 ||
    dashboardData.creditCard.length > 0 ||
    dashboardData.income.length > 0 ||
    dashboardData.expenses.length > 0 ||
    dashboardData.investments.length > 0 ||
    dashboardData.categories.length > 0 ||
    dashboardData.summary.totalExpenses !== 0 ||
    dashboardData.summary.balance !== 0;

  function handleFixedFilterToggle() {
    setFixedFilter((current) => {
      if (current === "all") {
        return "fixed";
      }

      if (current === "fixed") {
        return "not-fixed";
      }

      return "all";
    });
  }

  const fixedHeaderIcon =
    fixedFilter === "fixed" ? (
      <LocateFixed size={14} strokeWidth={2.2} aria-hidden />
    ) : fixedFilter === "not-fixed" ? (
      <Bolt size={14} strokeWidth={2.2} aria-hidden />
    ) : (
      <FunnelPlus size={14} strokeWidth={2.2} aria-hidden />
    );

  function renderMobilePaymentTypeIcon(paymentType: string) {
    const iconProps = { size: 15, strokeWidth: 2.1, "aria-hidden": true as const };

    switch (paymentType) {
      case "Cartao de Credito":
      case "Credito":
        return <CreditCard {...iconProps} />;
      case "Debito":
        return <Wallet {...iconProps} />;
      case "Pix":
        return <QrCode {...iconProps} />;
      case "Boleto":
        return <Ticket {...iconProps} />;
      case "Dinheiro":
        return <BadgeDollarSign {...iconProps} />;
      case "Transferencia":
        return <Landmark {...iconProps} />;
      default:
        return <Wallet {...iconProps} />;
    }
  }

  function formatFixedColumnValue(row: MonthlyExpenseItem) {
    if (!row.isFixed) {
      return "Nao";
    }

    return row.dueDay ? `F/${row.dueDay}` : "F";
  }

  const monthlyExpensesColumns = [
    {
      key: "name",
      header: "Nome",
      width: isMobileViewport ? "minmax(96px, 1.65fr)" : undefined,
      render: (row: MonthlyExpenseItem) => row.name,
    },
    {
      key: "category",
      header: "Categoria",
      width: isMobileViewport ? "minmax(72px, 0.85fr)" : undefined,
      render: (row: MonthlyExpenseItem) => row.category,
    },
    {
      key: "type",
      header: "Tipo",
      width: isMobileViewport ? "40px" : undefined,
      render: (row: MonthlyExpenseItem) =>
        isMobileViewport ? (
          <span
            className="inline-flex items-center justify-center"
            aria-label={row.paymentType}
            title={row.paymentType}
          >
            {renderMobilePaymentTypeIcon(row.paymentType)}
          </span>
        ) : row.paymentType,
    },
    {
      key: "fixed",
      header: (
        <button
          type="button"
          onClick={handleFixedFilterToggle}
          className="inline-flex items-center justify-center gap-1.5"
          aria-label="Alternar filtro da coluna Fixos"
          title="Clique para alternar: Fixos, Nao fixos e Todos"
        >
          <span className="hidden sm:inline">Fixos</span>
          {fixedHeaderIcon}
        </button>
      ),
      align: "center" as const,
      width: isMobileViewport ? "60px" : "92px",
      render: (row: MonthlyExpenseItem) => (
        <span
          className="inline-flex items-center justify-center"
          aria-label={row.isFixed ? `Fixo ${formatFixedColumnValue(row)}` : "Nao fixo"}
          title={row.isFixed ? `Fixo ${formatFixedColumnValue(row)}` : "Nao fixo"}
        >
          {formatFixedColumnValue(row)}
        </span>
      ),
    },
    {
      key: "amount",
      header: "Valor",
      align: "right" as const,
      width: isMobileViewport ? "minmax(78px, 0.9fr)" : undefined,
      render: (row: MonthlyExpenseItem) =>
        isMobileViewport
          ? formatCurrencyWithoutSymbol(row.amount)
          : formatCurrency(row.amount),
    },
    {
      key: "paid",
      header: "Pago",
      align: "center" as const,
      width: isMobileViewport ? "48px" : "76px",
      render: (row: MonthlyExpenseItem) => {
        const isUpdating = updatingTransactionIds.includes(row.id);

        return (
          <label className="inline-flex items-center justify-center">
            <input
              type="checkbox"
              checked={row.paymentStatus === "paid"}
              onChange={() => {
                void handleMonthlyExpensePaymentToggle(row);
              }}
              disabled={isUpdating}
              aria-label={`Marcar ${row.name} como pago`}
              className="h-4 w-4 cursor-pointer accent-primary disabled:cursor-not-allowed"
            />
          </label>
        );
      },
    },
    {
      key: "recurrenceEnd",
      header: <span aria-label="Fim recorrência">Fim R</span>,
      align: "center" as const,
      width: isMobileViewport ? "72px" : "118px",
      render: (row: MonthlyExpenseItem) => row.recurrenceEndLabel ?? "—",
    },
    {
      key: "actions",
      header: "Ações",
      align: "center" as const,
      width: isMobileViewport ? "72px" : "112px",
      render: (row: MonthlyExpenseItem) => {
        const actionStateId = row.sourceType === "fixed-cost" ? row.sourceId : row.id;
        const isDeleting = deletingTransactionIds.includes(actionStateId);
        const isEditing = editingTransactionIds.includes(actionStateId);
        const canEditInstallmentGroup = row.installmentGroupEdit !== null;
        const canEditSimpleTransaction = row.canEditSimpleTransaction;
        const canDeleteTransaction = row.sourceType === "transaction";
        const canManageRecurring = row.canManageRecurring;

        return (
          <div className="inline-grid grid-cols-[1.5rem_1.5rem] items-center justify-center gap-2">
            {canEditInstallmentGroup ? (
              <button
                type="button"
                onClick={() => {
                  handleOpenEditInstallmentGroup(row.installmentGroupEdit);
                }}
                disabled={isEditing}
                aria-label={`Editar grupo parcelado de ${row.name}`}
                title="Editar grupo parcelado"
                className="inline-flex h-6 w-6 items-center justify-center text-primary transition hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Pencil size={16} strokeWidth={2} aria-hidden />
              </button>
            ) : null}
            {canEditSimpleTransaction ? (
              <button
                type="button"
                onClick={() => {
                  handleOpenEditMonthlyExpense(row);
                }}
                disabled={isEditing}
                aria-label={`Editar ${row.name}`}
                title="Editar transacao"
                className="inline-flex h-6 w-6 items-center justify-center text-primary transition hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Pencil size={16} strokeWidth={2} aria-hidden />
              </button>
            ) : null}
            {canManageRecurring ? (
              <button
                type="button"
                onClick={() => {
                  handleOpenEditRecurringFixedCost(row);
                }}
                disabled={isEditing}
                aria-label={`Editar recorrencia de ${row.name}`}
                title="Editar recorrencia"
                className="inline-flex h-6 w-6 items-center justify-center text-primary transition hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Pencil size={16} strokeWidth={2} aria-hidden />
              </button>
            ) : null}
            {canDeleteTransaction ? (
              <button
                type="button"
                onClick={() => {
                  void handleDeleteMonthlyExpense(row);
                }}
                disabled={isDeleting}
                aria-label={`Deletar ${row.name}`}
                title="Deletar transacao"
                className="col-start-2 inline-flex h-6 w-6 items-center justify-center text-primary transition hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 size={16} strokeWidth={2} aria-hidden />
              </button>
            ) : null}
            {row.sourceType === "fixed-cost" ? (
              <button
                type="button"
                onClick={() => {
                  void handleDeleteMonthlyExpense(row);
                }}
                disabled={isDeleting}
                aria-label={`Desativar recorrencia de ${row.name}`}
                title="Desativar recorrencia"
                className="col-start-2 inline-flex h-6 w-6 items-center justify-center text-primary transition hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 size={16} strokeWidth={2} aria-hidden />
              </button>
            ) : null}
          </div>
        );
      },
    },
  ];
  const visibleMonthlyExpensesColumns = isMobileViewport
    ? monthlyExpensesColumns.filter((column) => column.key !== "category")
    : monthlyExpensesColumns;

  const creditCardColumns = [
    {
      key: "name",
      header: "Nome",
      render: (row: CreditCardItem) => row.description,
    },
    {
      key: "type",
      header: "Tipo",
      render: (row: CreditCardItem) => row.cardName,
    },
    {
      key: "installment",
      header: "Parc.",
      align: "center" as const,
      render: (row: CreditCardItem) => {
        const isInstallmentPurchase = row.installmentTotal > 1;

        return (
          <span
            className={[
              "inline-flex rounded-full px-3 py-1 font-mono text-[0.65rem] uppercase tracking-[0.12em]",
              isInstallmentPurchase
                ? "bg-primary-soft text-primary"
                : "bg-surface-soft text-muted",
            ].join(" ")}
          >
            {row.installmentCurrent}/{row.installmentTotal}
          </span>
        );
      },
    },
    {
      key: "amount",
      header: "Valor",
      align: "right" as const,
      render: (row: CreditCardItem) =>
        isMobileViewport
          ? formatCurrencyWithoutSymbol(row.amount)
          : formatCurrency(row.amount),
    },
    {
      key: "actions",
      header: "Acoes",
      align: "center" as const,
      width: isMobileViewport ? "72px" : "112px",
      render: (row: CreditCardItem) => {
        const isDeleting = deletingTransactionIds.includes(row.id);
        const isEditing = editingTransactionIds.includes(row.id);

        return (
          <div className="inline-grid grid-cols-[1.5rem_1.5rem] items-center justify-center gap-2">
            {row.installmentGroupEdit ? (
              <button
                type="button"
                onClick={() => {
                  handleOpenEditInstallmentGroup(row.installmentGroupEdit);
                }}
                disabled={isEditing}
                aria-label={`Editar grupo parcelado de ${row.description}`}
                title="Editar grupo parcelado"
                className="inline-flex h-6 w-6 items-center justify-center text-primary transition hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Pencil size={16} strokeWidth={2} aria-hidden />
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                void handleDeleteCreditCardExpense(row);
              }}
              disabled={isDeleting}
              aria-label={`Deletar ${row.description}`}
              title="Deletar transacao"
              className="col-start-2 inline-flex h-6 w-6 items-center justify-center text-primary transition hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 size={16} strokeWidth={2} aria-hidden />
            </button>
          </div>
        );
      },
    },
  ];

  function handleRetryLoad() {
    if (!activeMonthId) {
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setReloadToken((current) => current + 1);
  }

  async function handleMonthlyExpensePaymentToggle(row: MonthlyExpenseItem) {
    const nextStatus = row.paymentStatus === "paid" ? "PENDING" : "PAID";

    setUpdatingTransactionIds((current) => [...current, row.id]);

    try {
      if (row.sourceType === "fixed-cost") {
        await updateFixedCostMonthlyStatus({
          fixedCostId: row.sourceId,
          monthId: row.competence ?? activeMonthId ?? currentMonthId,
          status: nextStatus,
        });
      } else {
        await updateTransationPaymentStatus({
          transationId: row.sourceId,
          paymentStatus: nextStatus,
        });
      }

      setReloadToken((current) => current + 1);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Nao foi possivel atualizar o status de pagamento.",
      );
    } finally {
      setUpdatingTransactionIds((current) => current.filter((id) => id !== row.id));
    }
  }

  async function deleteTransactionWithConfirmation(params: {
    transactionId: string;
    label: string;
    kind: "transaction" | "fixed-cost";
    isInstallmentGroupTransaction: boolean;
  }) {
    setPendingDeleteTransaction({
      id: params.transactionId,
      label: params.label,
      kind: params.kind,
      isInstallmentGroupTransaction: params.isInstallmentGroupTransaction,
    });
  }

  function handleOpenEditMonthlyExpense(row: MonthlyExpenseItem) {
    if (!row.canEditSimpleTransaction) {
      return;
    }

    setPendingEditTransaction({
      id: row.id,
      name: row.name,
      amount: row.amount,
    });
  }

  function handleOpenEditRecurringFixedCost(row: MonthlyExpenseItem) {
    if (!row.recurringEdit) {
      return;
    }

    setPendingEditRecurringFixedCost(row.recurringEdit);
  }

  function handleOpenIncomeTransactions() {
    setIsIncomeTransactionsModalOpen(true);
  }

  function handleOpenEditIncomeTransaction(row: IncomeTransactionItem) {
    setPendingEditTransaction({
      id: row.id,
      name: row.name,
      amount: row.amount,
    });
  }

  function handleOpenDeleteIncomeTransaction(row: IncomeTransactionItem) {
    void deleteTransactionWithConfirmation({
      transactionId: row.id,
      label: row.name,
      kind: "transaction",
      isInstallmentGroupTransaction: false,
    });
  }

  async function handleOpenEditInstallmentGroup(
    group: InstallmentGroupEditAnchor | null,
    closeCardOnSuccess = false,
  ) {
    if (!group) {
      return;
    }

    const requestId = ++installmentGroupRequestId.current;
    setPendingEditInstallmentGroup(null);
    setLoadingInstallmentGroupId(group.transactionId);
    setInstallmentGroupLoadError(null);
    setFailedInstallmentGroupRequest(null);

    try {
      const summary = await getInstallmentGroupSummary(group.transactionId);
      if (requestId !== installmentGroupRequestId.current) return;
      if (closeCardOnSuccess) setOpenCardTransactionsState(null);
      setPendingEditInstallmentGroup({
        transactionId: group.transactionId,
        name: summary.name,
        totalAmount: Number(summary.totalAmount),
        startDate: summary.startDate,
        installments: summary.installments,
        paidInstallments: summary.paidInstallments ?? 0,
        paymentMethod: summary.paymentMethod,
        cardId: summary.cardId,
        cardName: summary.cardName,
      });
    } catch (error) {
      if (requestId !== installmentGroupRequestId.current) return;
      setInstallmentGroupLoadError(
        error instanceof Error ? error.message : "Nao foi possivel carregar o grupo parcelado.",
      );
      setFailedInstallmentGroupRequest({ group, closeCardOnSuccess });
    } finally {
      if (requestId === installmentGroupRequestId.current) {
        setLoadingInstallmentGroupId(null);
      }
    }
  }

  async function handleConfirmEditTransaction(payload: {
    name: string;
    amount: string;
  }) {
    if (!pendingEditTransaction) {
      return;
    }

    setEditingTransactionIds((current) => [...current, pendingEditTransaction.id]);
    setErrorMessage(null);

    try {
      await updateTransation({
        transationId: pendingEditTransaction.id,
        name: payload.name,
        amount: payload.amount,
      });
      setPendingEditTransaction(null);
      setIsLoading(true);
      setReloadToken((current) => current + 1);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Nao foi possivel editar a transacao.",
      );
    } finally {
      setEditingTransactionIds((current) =>
        current.filter((id) => id !== pendingEditTransaction.id),
      );
    }
  }

  async function handleConfirmEditRecurringFixedCost(payload: {
    fixedCostId: string;
    name: string;
    defaultAmount: string;
    dueDay: number;
    competence: string | null;
    paymentStatus: "paid" | "pending";
    deactivateRecurring: boolean;
    endDate: string | null;
  }) {
    setEditingTransactionIds((current) => [...current, payload.fixedCostId]);
    setErrorMessage(null);

    try {
      await updateFixedCost({
        fixedCostId: payload.fixedCostId,
        payload: {
          name: payload.name,
          defaultAmount: payload.defaultAmount,
          dueDay: payload.dueDay,
          isActive: payload.deactivateRecurring ? false : true,
          endDate: payload.endDate,
        },
      });

      if (
        !payload.deactivateRecurring &&
        payload.competence &&
        payload.paymentStatus === "pending"
      ) {
        await updateFixedCostMonthlyStatus({
          fixedCostId: payload.fixedCostId,
          monthId: payload.competence,
          status: "PENDING",
          amount: payload.defaultAmount,
        });
      }

      setPendingEditRecurringFixedCost(null);
      setIsLoading(true);
      setReloadToken((current) => current + 1);
    } catch (error) {
      if (
        error instanceof DashboardApiError &&
        error.code === "FIXED_COST_END_DATE_CONFIRMATION_REQUIRED"
      ) {
        const pendingCount = error.pendingMonthlyCount ?? 0;
        const confirmed = window.confirm(
          pendingCount > 0
            ? `A recorrencia sera encerrada e ${pendingCount} mensalidade(s) pendente(s) posterior(es) sera(ao) excluida(s). Deseja continuar?`
            : "A recorrencia sera encerrada na data escolhida. Deseja continuar?",
        );
        if (confirmed) {
          try {
            await updateFixedCost({
              fixedCostId: payload.fixedCostId,
              payload: {
                name: payload.name,
                defaultAmount: payload.defaultAmount,
                dueDay: payload.dueDay,
                isActive: payload.deactivateRecurring ? false : true,
                endDate: payload.endDate,
                confirmEndDateChange: true,
              },
            });
            setPendingEditRecurringFixedCost(null);
            setIsLoading(true);
            setReloadToken((current) => current + 1);
            return;
          } catch (confirmationError) {
            setErrorMessage(
              confirmationError instanceof Error
                ? confirmationError.message
                : "Nao foi possivel confirmar o encerramento da recorrencia.",
            );
            return;
          }
        }
        return;
      }
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Nao foi possivel editar a recorrencia.",
      );
    } finally {
      setEditingTransactionIds((current) =>
        current.filter((id) => id !== payload.fixedCostId),
      );
    }
  }

  async function handleConfirmEditInstallmentGroup(payload: {
    transationId: string;
    name: string;
    amount: string;
    Date: string;
    installments: number;
    paymentMethod: "CREDIT_CARD" | "PIX";
    cardId?: string;
  }) {
    setEditingTransactionIds((current) => [...current, payload.transationId]);
    setErrorMessage(null);

    try {
      await updateInstallmentGroup(payload);
      setPendingEditInstallmentGroup(null);
      setIsLoading(true);
      setReloadToken((current) => current + 1);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Nao foi possivel editar o grupo parcelado.",
      );
    } finally {
      setEditingTransactionIds((current) =>
        current.filter((id) => id !== payload.transationId),
      );
    }
  }

  async function handleConfirmDeleteTransaction() {
    if (!pendingDeleteTransaction) {
      return;
    }

    setDeletingTransactionIds((current) => [...current, pendingDeleteTransaction.id]);
    setErrorMessage(null);

    try {
      if (pendingDeleteTransaction.kind === "fixed-cost") {
        await updateFixedCost({
          fixedCostId: pendingDeleteTransaction.id,
          payload: {
            isActive: false,
          },
        });
      } else {
        await deleteTransation({ transationId: pendingDeleteTransaction.id });
      }
      setPendingDeleteTransaction(null);
      setIsLoading(true);
      setReloadToken((current) => current + 1);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Nao foi possivel deletar a transacao.",
      );
    } finally {
      setDeletingTransactionIds((current) =>
        current.filter((id) => id !== pendingDeleteTransaction.id),
      );
    }
  }

  async function handleOpenCardTransactions(
    cardName: string,
    mode: "month" | "total",
  ) {
    setOpenCardTransactionsState({
      cardName,
      scopeLabel: mode === "total" ? "Total pendentes" : "Mes selecionado",
      transactions: [],
      isLoading: true,
      errorMessage: null,
    });

    try {
      const transactions = await getTransactionsByCard(cardName);
      const filteredTransactions = activeMonthId
        ? transactions.filter((transaction) =>
            mode === "month"
              ? isTransactionInMonthId(transaction.Date, activeMonthId)
              : true,
          )
        : transactions;

      setOpenCardTransactionsState((current) => {
        if (!current || current.cardName !== cardName) {
          return current;
        }

        return {
          ...current,
          transactions: filteredTransactions,
          isLoading: false,
        };
      });
    } catch (error) {
      setOpenCardTransactionsState((current) => {
        if (!current || current.cardName !== cardName) {
          return current;
        }

        return {
          ...current,
          transactions: [],
          isLoading: false,
          errorMessage:
            error instanceof Error
              ? error.message
              : "Nao foi possivel carregar as transacoes do cartao.",
        };
      });
    }
  }

  function handleOpenEditInstallmentGroupFromCard(transaction: ApiTransaction) {
    void handleOpenEditInstallmentGroup(
      mapDashboardViewModel({
        monthId: activeMonthId ?? currentMonthId,
        summary: {},
        fixedCosts: { data: [] },
        transactions: [transaction],
        creditCard: {},
      }).creditCard[0]?.installmentGroupEdit ?? null,
      true,
    );
  }

  async function handleDeleteMonthlyExpense(row: MonthlyExpenseItem) {
    await deleteTransactionWithConfirmation({
      transactionId: row.sourceId,
      label: row.name,
      kind: row.sourceType,
      isInstallmentGroupTransaction: row.isInstallmentGroupTransaction,
    });
  }

  async function handleDeleteCreditCardExpense(row: CreditCardItem) {
    await deleteTransactionWithConfirmation({
      transactionId: row.id,
      label: row.description,
      kind: "transaction",
      isInstallmentGroupTransaction: row.canDeletePendingInstallments,
    });
  }

  const activePeriodLabel = activeMonthId
    ? formatMonthLabel(activeMonthId)
    : `o ano de ${activeYear}`;

  const monthSelector = (
    <MonthSelector
      years={yearOptions}
      activeYear={activeYear}
      months={monthOptions}
      activeMonthId={activeMonthId}
      onYearChange={handleYearChange}
      onMonthChange={handleMonthChange}
    />
  );

  const summaryCards = <MonthlySummary summary={dashboardData.summary} />;

  const dashboardFeedback = (
    <>
      {isLoading ? (
        <div className="border border-border bg-surface p-4 text-sm text-muted">
          Carregando dados de {activePeriodLabel}...
        </div>
      ) : null}
      {errorMessage ? (
        <div className="flex flex-col gap-3 border border-border bg-danger-soft p-4 text-sm text-danger-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>Nao foi possivel atualizar o dashboard: {errorMessage}</p>
          <button
            type="button"
            onClick={handleRetryLoad}
            className="inline-flex items-center justify-center border border-primary px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary transition hover:bg-primary hover:text-white"
          >
            Tentar novamente
          </button>
        </div>
      ) : null}
      {cardSuccessMessage ? (
        <div className="border border-border bg-primary-soft p-4 text-sm text-primary-strong">
          {cardSuccessMessage}
        </div>
      ) : null}
      {!isLoading && !errorMessage && !activeMonthId ? (
        <div className="border border-border bg-surface p-4 text-sm text-muted">
          Nenhum mes disponivel para o ano de {activeYear}.
        </div>
      ) : null}
      {!isLoading && !errorMessage && activeMonthId && !hasDashboardData ? (
        <div className="border border-border bg-surface p-4 text-sm text-muted">
          Nenhum dado encontrado para {activePeriodLabel}.
        </div>
      ) : null}
    </>
  );

  const monthlyExpensesSection = (
    <AccordionCard
      title="Gastos do Mês"
      titleBadge={monthlyExpensesCountLabel}
      total={formatCurrency(sumAmounts(filteredMonthlyExpenses))}
      showPlusBeforeTotal
      onPlusClick={() => setIsAddMonthlyExpenseModalOpen(true)}
      defaultOpen
      compact
      flushHorizontalPadding
      minimalHorizontalPaddingOnMobile
    >
      <LedgerTableCard<MonthlyExpenseItem>
        title="Gastos do Mês"
        total={formatCurrency(sumAmounts(filteredMonthlyExpenses))}
        rows={filteredMonthlyExpenses}
        columns={visibleMonthlyExpensesColumns}
        hideHeader
        embedded
        compact
        flushHorizontalPadding
        borderlessOnMobile
      />
    </AccordionCard>
  );

  const creditCardSection = (
    <AccordionCard
      title="Cartão de Crédito"
      titleBadge={creditCardCountLabel}
      titleActionLabel="Cadastrar cartão"
      onTitleActionClick={() => {
        setCardSuccessMessage(null);
        setIsAddCardModalOpen(true);
      }}
      total={formatCurrency(sumAmounts(dashboardData.creditCard))}
      compact
      flushHorizontalPadding
      minimalHorizontalPaddingOnMobile
    >
      <LedgerTableCard<CreditCardItem>
        title="Cartão de Crédito"
        total={formatCurrency(sumAmounts(dashboardData.creditCard))}
        rows={dashboardData.creditCard}
        columns={creditCardColumns}
        hideHeader
        embedded
        compact
        flushHorizontalPadding
        borderlessOnMobile
      />
    </AccordionCard>
  );

  const sidebar = (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-1 sm:gap-0 xl:gap-6">
        <BreakdownListCard
          title="Entradas"
          rows={toBreakdownRows(dashboardData.income)}
          totalLabel="Total"
          totalValue={formatCurrency(sumAmounts(dashboardData.income))}
          tone="income"
          onAddClick={() => setIsAddIncomeModalOpen(true)}
          addButtonLabel="Adicionar entrada"
          addButtonVariant="ghost"
          onHeaderActionClick={handleOpenIncomeTransactions}
          headerActionLabel="Ver entradas do mes"
          headerActionIcon={<List size={15} strokeWidth={2.2} />}
        />
        <BreakdownListCard
          title="Saidas"
          rows={toBreakdownRows(dashboardData.expenses)}
          totalLabel="Total"
          totalValue={formatCurrency(sumAmounts(dashboardData.expenses))}
          tone="expense"
        />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-1 sm:gap-0 xl:gap-6">
        <BreakdownListCard
          title="Investimentos"
          rows={toBreakdownRows(dashboardData.investments)}
          totalLabel="Total Aplicado"
          mobileTotalLabel="Total"
          totalValue={formatCurrency(sumAmounts(dashboardData.investments))}
          tone="investment"
          onSelect={isLoading ? undefined : setInvestmentName}
          onAddClick={() => setIsAddInvestmentModalOpen(true)}
          addButtonLabel="Adicionar investimento"
          addButtonVariant="ghost"
          hideItemsSuffixOnMobile
        />
        <div className="grid grid-cols-1 gap-2 sm:gap-0 xl:gap-6">
          <CardSpendCard
            items={dashboardData.cardSpending}
            onItemClick={(item, mode) => {
              void handleOpenCardTransactions(item.label, mode);
            }}
          />
          <CategoryCard items={dashboardData.categories} />
        </div>
      </div>
    </>
  );

  return (
    <>
      <IncomeTransactionsModal
        isOpen={isIncomeTransactionsModalOpen}
        monthLabel={dashboardData.monthLabel}
        transactions={dashboardData.incomeTransactions}
        editingTransactionIds={editingTransactionIds}
        deletingTransactionIds={deletingTransactionIds}
        onEdit={handleOpenEditIncomeTransaction}
        onDelete={handleOpenDeleteIncomeTransaction}
        onClose={() => setIsIncomeTransactionsModalOpen(false)}
      />
      <CardOpenTransactionsModal
        isOpen={openCardTransactionsState !== null}
        cardName={openCardTransactionsState?.cardName ?? ""}
        scopeLabel={openCardTransactionsState?.scopeLabel ?? ""}
        transactions={openCardTransactionsState?.transactions ?? []}
        isLoading={openCardTransactionsState?.isLoading ?? false}
        errorMessage={openCardTransactionsState?.errorMessage ?? null}
        editingTransactionIds={editingTransactionIds}
        onEditInstallmentGroup={handleOpenEditInstallmentGroupFromCard}
        onClose={() => {
          ++installmentGroupRequestId.current;
          setOpenCardTransactionsState(null);
          setLoadingInstallmentGroupId(null);
          setInstallmentGroupLoadError(null);
          setFailedInstallmentGroupRequest(null);
        }}
      />
      {loadingInstallmentGroupId ? (
        <div role="status" className="fixed bottom-4 left-4 right-4 z-[70] mx-auto max-w-lg border border-border bg-surface p-4 text-sm text-muted shadow-lg">
          Carregando valor total do grupo parcelado...
        </div>
      ) : null}
      {installmentGroupLoadError ? (
        <div role="alert" className="fixed bottom-4 left-4 right-4 z-[70] mx-auto flex max-w-lg flex-col gap-3 border border-border bg-danger-soft p-4 text-sm text-danger-foreground shadow-lg sm:flex-row sm:items-center sm:justify-between">
          <p>Nao foi possivel abrir o grupo parcelado: {installmentGroupLoadError}</p>
          {failedInstallmentGroupRequest ? (
            <button
              type="button"
              onClick={() => {
                void handleOpenEditInstallmentGroup(
                  failedInstallmentGroupRequest.group,
                  failedInstallmentGroupRequest.closeCardOnSuccess,
                );
              }}
              className="inline-flex items-center justify-center border border-primary px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary transition hover:bg-primary hover:text-white"
            >
              Tentar novamente
            </button>
          ) : null}
        </div>
      ) : null}
      <DeleteTransactionModal
        isOpen={pendingDeleteTransaction !== null}
        isSubmitting={
          pendingDeleteTransaction
            ? deletingTransactionIds.includes(pendingDeleteTransaction.id)
            : false
        }
        transactionLabel={pendingDeleteTransaction?.label ?? ""}
        title={
          pendingDeleteTransaction?.kind === "fixed-cost"
            ? "Desativar recorrencia"
            : "Confirmar exclusao"
        }
        description={
          pendingDeleteTransaction?.kind === "fixed-cost"
            ? "As competencias pagas permanecerao no historico. As ocorrencias abertas e futuras deixarao de fazer parte da recorrencia."
            : pendingDeleteTransaction?.isInstallmentGroupTransaction
              ? "As parcelas ja pagas serao mantidas no historico. Apenas as parcelas em aberto serao deletadas."
              : "Esta transacao sera deletada permanentemente."
        }
        confirmLabel={
          pendingDeleteTransaction?.kind === "fixed-cost"
            ? "Desativar"
            : "Deletar"
        }
        onClose={() => setPendingDeleteTransaction(null)}
        onConfirm={() => {
          void handleConfirmDeleteTransaction();
        }}
      />
      <EditTransactionModal
        isOpen={pendingEditTransaction !== null}
        isSubmitting={
          pendingEditTransaction
            ? editingTransactionIds.includes(pendingEditTransaction.id)
            : false
        }
        transaction={pendingEditTransaction}
        onClose={() => setPendingEditTransaction(null)}
        onConfirm={(payload) => {
          void handleConfirmEditTransaction(payload);
        }}
      />
      <EditRecurringFixedCostModal
        isOpen={pendingEditRecurringFixedCost !== null}
        isSubmitting={
          pendingEditRecurringFixedCost
            ? editingTransactionIds.includes(pendingEditRecurringFixedCost.fixedCostId)
            : false
        }
        fixedCost={pendingEditRecurringFixedCost}
        onClose={() => setPendingEditRecurringFixedCost(null)}
        onConfirm={(payload) => {
          void handleConfirmEditRecurringFixedCost(payload);
        }}
      />
      <EditInstallmentGroupModal
        isOpen={pendingEditInstallmentGroup !== null}
        isSubmitting={
          pendingEditInstallmentGroup
            ? editingTransactionIds.includes(pendingEditInstallmentGroup.transactionId)
            : false
        }
        userId={userId}
        group={pendingEditInstallmentGroup}
        onClose={() => setPendingEditInstallmentGroup(null)}
        onConfirm={(payload) => {
          void handleConfirmEditInstallmentGroup(payload);
        }}
      />
      <AddCardModal
        isOpen={isAddCardModalOpen}
        onClose={() => setIsAddCardModalOpen(false)}
        onCreated={(cardName) => {
          setCardSuccessMessage(`Cartao ${cardName} cadastrado com sucesso.`);
        }}
      />
      <AddMonthlyExpenseModal
        isOpen={isAddMonthlyExpenseModalOpen}
        onClose={() => setIsAddMonthlyExpenseModalOpen(false)}
        userId={userId}
        fallbackMonthId={activeMonthId}
        onCreated={() => {
          setIsLoading(true);
          setErrorMessage(null);
          setReloadToken((current) => current + 1);
        }}
      />
      <AddIncomeModal
        isOpen={isAddIncomeModalOpen}
        onClose={() => setIsAddIncomeModalOpen(false)}
        userId={userId}
        fallbackMonthId={activeMonthId}
        onCreated={() => {
          setIsLoading(true);
          setErrorMessage(null);
          setReloadToken((current) => current + 1);
        }}
      />
      {!isLoading && investmentName !== null && (
        <InvestmentDetails
          name={investmentName}
          items={dashboardData.contributions.get(investmentName) ?? []}
          verified={dashboardData.investmentsVerified}
          onClose={() => setInvestmentName(null)}
          onSaved={handleRetryLoad}
        />
      )}
      <AddInvestmentModal
        isOpen={isAddInvestmentModalOpen}
        onClose={() => setIsAddInvestmentModalOpen(false)}
        userId={userId}
        fallbackMonthId={activeMonthId}
        onCreated={() => {
          setIsLoading(true);
          setErrorMessage(null);
          setReloadToken((current) => current + 1);
        }}
      />
      <DashboardShell
        accountActions={accountActions}
        monthSelector={monthSelector}
        summaryCards={summaryCards}
        primaryTable={null}
        secondaryTables={
          <div className="flex flex-col gap-2 sm:gap-6">
            {dashboardFeedback}
            {monthlyExpensesSection}
            {creditCardSection}
          </div>
        }
        sidebar={sidebar}
      />
    </>
  );
}
