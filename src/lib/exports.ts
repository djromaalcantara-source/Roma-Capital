import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { formatDateBR, formatMonthLabel, formatMonthNameOnly } from './dates';
import { formatBRL, formatPercent } from './format';
import type { AnnualMonthRow, CardMetrics, MonthSummary } from './ledger';
import { KIND_LABELS, type Account, type Category, type IncomeSource, type LedgerEntry } from '../types';

function entryStatusLabel(e: LedgerEntry): string {
  if (e.isPendingValue) return 'A informar';
  return e.status === 'realizado' ? 'Realizado' : 'Agendado';
}

function entryValueLabel(e: LedgerEntry): string {
  if (e.isPendingValue) {
    return e.hasEstimate ? `Est. ${formatBRL(e.estimatedAmount)}` : 'Valor a informar';
  }
  return formatBRL(e.amount);
}

function buildRowsForExport(
  entries: LedgerEntry[],
  accounts: Account[],
  categories: Category[],
  sources: IncomeSource[]
) {
  const accMap = new Map(accounts.map((a) => [a.id, a.name]));
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const srcMap = new Map(sources.map((s) => [s.id, s.name]));

  return entries.map((e) => ({
    Data: formatDateBR(e.date),
    'Mês de Referência': e.dueMonth,
    Descrição: e.title,
    Tipo: KIND_LABELS[e.kind],
    Categoria: e.categoryId ? catMap.get(e.categoryId) || '-' : '-',
    Fonte: e.sourceId ? srcMap.get(e.sourceId) || '-' : '-',
    Conta:
      e.kind === 'transferencia'
        ? `${accMap.get(e.accountId) || '-'} → ${accMap.get(e.toAccountId) || '-'}`
        : accMap.get(e.accountId) || '-',
    Situação: entryStatusLabel(e),
    'Valor (R$)': e.hasAmount ? e.amount : null,
    'Valor Estimado (R$)': e.isPendingValue && e.hasEstimate ? e.estimatedAmount : null,
    Exibição: entryValueLabel(e),
    Observações: e.notes || '',
  }));
}

export function exportMonthCSV(
  summary: MonthSummary,
  accounts: Account[],
  categories: Category[],
  sources: IncomeSource[]
): void {
  const rows = buildRowsForExport(summary.entries, accounts, categories, sources);
  const headers = [
    'Data',
    'Mês de Referência',
    'Descrição',
    'Tipo',
    'Categoria',
    'Fonte',
    'Conta',
    'Situação',
    'Valor (R$)',
    'Valor Estimado (R$)',
    'Observações',
  ];

  const escape = (val: unknown) => {
    const str = String(val ?? '');
    if (str.includes(';') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.join(';'),
    ...rows.map((r) =>
      [
        r.Data,
        r['Mês de Referência'],
        r.Descrição,
        r.Tipo,
        r.Categoria,
        r.Fonte,
        r.Conta,
        r.Situação,
        r['Valor (R$)'] !== null ? r['Valor (R$)'].toFixed(2).replace('.', ',') : 'A informar',
        r['Valor Estimado (R$)'] !== null
          ? r['Valor Estimado (R$)'].toFixed(2).replace('.', ',')
          : '',
        r.Observações,
      ]
        .map(escape)
        .join(';')
    ),
  ];

  // UTF-8 BOM so Excel opens Portuguese accents properly
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `roma-capital-${summary.month}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportMonthExcel(
  summary: MonthSummary,
  annualRows: AnnualMonthRow[],
  year: number,
  accounts: Account[],
  categories: Category[],
  sources: IncomeSource[]
): void {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Resumo do Mês
  const summarySheetRows = [
    { Indicador: 'Período', Valor: formatMonthLabel(summary.month) },
    { Indicador: 'Situação da Previsão', Valor: summary.isForecastIncomplete ? `INCOMPLETA (${summary.pendingCount} valor(es) a informar)` : 'Completa' },
    { Indicador: 'Saldo Inicial do Mês', Valor: summary.startingBalance },
    { Indicador: 'Saldo Realizado', Valor: summary.realizedBalance },
    { Indicador: 'Ganhos Realizados', Valor: summary.realizedIncome },
    { Indicador: 'Ganhos Agendados', Valor: summary.scheduledIncome },
    { Indicador: 'Ganhos Totais', Valor: summary.totalIncome },
    { Indicador: 'Gastos Realizados', Valor: summary.realizedExpense },
    { Indicador: 'Gastos Agendados Conhecidos', Valor: summary.scheduledExpense },
    { Indicador: 'Gastos Totais Conhecidos', Valor: summary.totalKnownExpense },
    { Indicador: 'Aportes Realizados', Valor: summary.realizedAporte },
    { Indicador: 'Aportes Agendados', Valor: summary.scheduledAporte },
    { Indicador: 'Total de Aportes', Valor: summary.totalAporte },
    { Indicador: 'Previsão Conhecida (sem estimativas)', Valor: summary.knownForecast },
    ...(summary.hasAnyEstimate
      ? [
          { Indicador: 'Estimativas de Pendentes (estimada)', Valor: summary.estimatedPendingTotal },
          { Indicador: 'Previsão com Estimativas (estimada)', Valor: summary.estimatedForecast },
        ]
      : []),
  ];
  const wsSummary = XLSX.utils.json_to_sheet(summarySheetRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumo');

  // Sheet 2: Lançamentos
  const txRows = buildRowsForExport(summary.entries, accounts, categories, sources);
  const wsTx = XLSX.utils.json_to_sheet(txRows);
  XLSX.utils.book_append_sheet(wb, wsTx, 'Lançamentos');

  // Sheet 3: Anual
  const annualSheetRows = annualRows.map((row) => ({
    Mês: formatMonthNameOnly(row.monthIndex),
    'Ganhos (R$)': row.income,
    'Gastos Conhecidos (R$)': row.expenseKnown,
    'Aportes (R$)': row.aporte,
    'Resultado Conhecido (R$)': row.resultKnown,
    'Saldo Previsto Conhecido (R$)': row.endingBalanceKnown,
    Pendentes: row.pendingCount,
    Status: row.isIncomplete ? 'Previsão incompleta' : 'Completa',
  }));
  const wsAnnual = XLSX.utils.json_to_sheet(annualSheetRows);
  XLSX.utils.book_append_sheet(wb, wsAnnual, `Anual ${year}`);

  XLSX.writeFile(wb, `roma-capital-${summary.month}.xlsx`);
}

export function generateMonthPDF(
  summary: MonthSummary,
  previousSummary: MonthSummary,
  accounts: { account: Account; realizedBalance: number; projectedBalance: number }[],
  cards: CardMetrics[],
  categories: Category[],
  sources: IncomeSource[],
  allAccounts: Account[]
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 16;

  // Header band (black + gold accent)
  doc.setFillColor(10, 10, 12);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setFillColor(250, 204, 21);
  doc.rect(0, 27, pageWidth, 1.4, 'F');

  doc.setTextColor(250, 204, 21);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('ROMA CAPITAL', margin, 13);

  doc.setTextColor(228, 228, 231);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Relatório Financeiro — ${formatMonthLabel(summary.month)}`, margin, 20.5);

  doc.setFontSize(8.5);
  doc.setTextColor(161, 161, 170);
  doc.text('Fuso: America/Fortaleza', pageWidth - margin, 20.5, { align: 'right' });

  y = 35;

  // Incomplete forecast warning banner
  if (summary.isForecastIncomplete) {
    doc.setFillColor(254, 243, 199);
    doc.setDrawColor(217, 119, 6);
    doc.setLineWidth(0.3);
    doc.roundedRect(margin, y, pageWidth - margin * 2, 13, 2, 2, 'FD');
    doc.setTextColor(146, 64, 14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(
      `PREVISÃO INCOMPLETA — ${summary.pendingCount} valor(es) a informar`,
      margin + 4,
      y + 5.2
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    const pendingNames = summary.pendingItems.map((p) => `${p.title} (${formatDateBR(p.date)})`).join(', ');
    const clipped = pendingNames.length > 105 ? pendingNames.slice(0, 102) + '...' : pendingNames;
    doc.text(`Pendentes: ${clipped}`, margin + 4, y + 9.8);
    y += 18;
  }

  // Summary KPIs table
  doc.setTextColor(24, 24, 27);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Resumo do Mês', margin, y);
  y += 3;

  const deltaIncome = summary.totalIncome - previousSummary.totalIncome;
  const deltaExpense = summary.totalKnownExpense - previousSummary.totalKnownExpense;
  const deltaResult = summary.monthResultKnown - previousSummary.monthResultKnown;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [24, 24, 27], textColor: [250, 204, 21], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.3, textColor: [39, 39, 42] },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
    head: [['Indicador', 'Valor', 'Comparação mês anterior']],
    body: [
      ['Saldo realizado', formatBRL(summary.realizedBalance), `Saldo inicial: ${formatBRL(summary.startingBalance)}`],
      ['Ganhos realizados', formatBRL(summary.realizedIncome), `Agendados: ${formatBRL(summary.scheduledIncome)}`],
      ['Ganhos totais', formatBRL(summary.totalIncome), `${deltaIncome >= 0 ? '+' : ''}${formatBRL(deltaIncome)} vs ${formatMonthLabel(previousSummary.month)}`],
      ['Gastos fixos conhecidos', formatBRL(summary.totalKnownFixedExpense), `Realizados: ${formatBRL(summary.realizedFixedExpense)}`],
      ['Gastos variáveis / faturas (informados)', formatBRL(summary.totalVariableKnownExpense), `${summary.pendingCount} pendente(s)`],
      ['Gastos aleatórios (avulsos)', formatBRL(summary.totalRandomExpense), '-'],
      ['Gastos totais conhecidos', formatBRL(summary.totalKnownExpense), `${deltaExpense >= 0 ? '+' : ''}${formatBRL(deltaExpense)} vs mês ant.`],
      ['Aportes de investimentos', formatBRL(summary.totalAporte), `Realiz.: ${formatBRL(summary.realizedAporte)} | Agend.: ${formatBRL(summary.scheduledAporte)}`],
      ['Resultado conhecido do mês', formatBRL(summary.monthResultKnown), `${deltaResult >= 0 ? '+' : ''}${formatBRL(deltaResult)} vs mês ant.`],
      [
        summary.isForecastIncomplete ? 'Previsão conhecida (INCOMPLETA)' : 'Previsão final do mês',
        formatBRL(summary.knownForecast),
        summary.hasAnyEstimate ? `C/ estimativas: ${formatBRL(summary.estimatedForecast)}` : 'Sem estimativas',
      ],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // Earnings by source
  if (summary.earningsBySource.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(24, 24, 27);
    doc.text('Ganhos por Fonte', margin, y);
    y += 2.5;
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'striped',
      headStyles: { fillColor: [22, 101, 52], textColor: [255, 255, 255], fontSize: 8.2 },
      bodyStyles: { fontSize: 8.1 },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
      head: [['Fonte', 'Valor', '% dos Ganhos']],
      body: summary.earningsBySource.map((s) => [
        s.name,
        formatBRL(s.amount),
        formatPercent(s.percentOfIncome),
      ]),
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  }

  // Expenses by category
  if (summary.expensesByCategory.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(24, 24, 27);
    doc.text('Gastos por Categoria', margin, y);
    y += 2.5;
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'striped',
      headStyles: { fillColor: [153, 27, 27], textColor: [255, 255, 255], fontSize: 8.2 },
      bodyStyles: { fontSize: 8.1 },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
      head: [['Categoria', 'Valor Conhecido', 'Teto / %', 'Pendentes']],
      body: summary.expensesByCategory.map((c) => [
        c.name,
        formatBRL(c.amount),
        c.cap > 0 && c.percentOfCap !== null
          ? `${formatBRL(c.cap)} (${formatPercent(c.percentOfCap, 0)})`
          : formatPercent(c.percentOfExpenses),
        c.pendingCount > 0 ? `${c.pendingCount} a informar` : '-',
      ]),
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  }

  // Accounts & Credit Cards
  if (y > 235) {
    doc.addPage();
    y = 16;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(24, 24, 27);
  doc.text('Contas e Cartões', margin, y);
  y += 2.5;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: { fillColor: [39, 39, 42], textColor: [250, 204, 21], fontSize: 8 },
    bodyStyles: { fontSize: 7.9 },
    columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' } },
    head: [['Item', 'Detalhes', 'Realizado / Usado', 'Previsto / Limite']],
    body: [
      ...accounts.map((a) => [
        a.account.name,
        'Conta',
        formatBRL(a.realizedBalance),
        formatBRL(a.projectedBalance),
      ]),
      ...cards.map((c) => [
        `Cartão ${c.card.name}`,
        `Fecha dia ${c.card.closingDay} · Vence dia ${c.card.dueDay}`,
        `${formatBRL(c.usedOpenAmount)} usado`,
        formatBRL(c.card.limit),
      ]),
    ],
  });

  // New page for full chronological ledger table
  doc.addPage();
  doc.setTextColor(24, 24, 27);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`Lançamentos Detalhados — ${formatMonthLabel(summary.month)}`, margin, 16);

  const accMap = new Map(allAccounts.map((a) => [a.id, a.name]));
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const srcMap = new Map(sources.map((s) => [s.id, s.name]));

  autoTable(doc, {
    startY: 21,
    margin: { left: margin, right: margin },
    theme: 'striped',
    headStyles: { fillColor: [10, 10, 12], textColor: [250, 204, 21], fontSize: 7.5 },
    bodyStyles: { fontSize: 7.4, textColor: [39, 39, 42] },
    columnStyles: { 5: { halign: 'right' } },
    head: [['Data', 'Descrição', 'Tipo', 'Categoria / Fonte', 'Conta', 'Valor', 'Situação']],
    body: summary.entries.map((e) => [
      formatDateBR(e.date),
      e.title,
      KIND_LABELS[e.kind],
      e.categoryId
        ? catMap.get(e.categoryId) || '-'
        : e.sourceId
        ? srcMap.get(e.sourceId) || '-'
        : '-',
      accMap.get(e.accountId) || '-',
      entryValueLabel(e),
      entryStatusLabel(e),
    ]),
  });

  doc.save(`roma-capital-relatorio-${summary.month}.pdf`);
}
