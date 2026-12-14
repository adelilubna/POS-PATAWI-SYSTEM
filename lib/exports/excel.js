function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function worksheetXml(name, rows) {
  const normalizedName = escapeXml(name);
  const rowXml = rows
    .map(
      (row) =>
        `<Row>${row
          .map(
            (value) =>
              `<Cell><Data ss:Type="${typeof value === "number" ? "Number" : "String"}">${escapeXml(value)}</Data></Cell>`,
          )
          .join("")}</Row>`,
    )
    .join("");

  return `<Worksheet ss:Name="${normalizedName}"><Table>${rowXml}</Table></Worksheet>`;
}

export function createExcelXml(report) {
  const summaryRows = [
    ["PATAWI POS Sales Report"],
    ["Periode", `${report.range.from} - ${report.range.to}`],
    ["Gross Sales", report.summary.grossSales],
    ["Discounts", report.summary.discounts],
    ["Tax", report.summary.tax],
    ["Service Charge", report.summary.serviceCharge],
    ["Net Sales", report.summary.netSales],
    ["Total Revenue", report.summary.totalRevenue],
    ["Transactions", report.summary.transactionCount],
    ["Average Transaction", report.summary.averageTransactionValue],
    ["Cost of Goods", report.summary.costOfGoods],
    ["Estimated Gross Profit", report.summary.estimatedGrossProfit],
  ];
  const sourceRows = [
    [
      "Transaction Number",
      "Paid At",
      "Cashier",
      "Order Type",
      "Gross Sales",
      "Discount",
      "Tax",
      "Service Charge",
      "Total",
      "Transaction ID",
    ],
    ...report.sourceTransactions.map((transaction) => [
      transaction.transactionNumber,
      transaction.paidAt.toISOString(),
      transaction.cashierName,
      transaction.orderType,
      transaction.grossSales,
      transaction.discountAmount,
      transaction.taxAmount,
      transaction.serviceChargeAmount,
      transaction.totalAmount,
      transaction.id,
    ]),
  ];

  return `<?xml version="1.0"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
${worksheetXml("Summary", summaryRows)}
${worksheetXml("Source Transactions", sourceRows)}
</Workbook>`;
}
