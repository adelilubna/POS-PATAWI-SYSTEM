"use client";

import {
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatCurrency } from "@/lib/utils/format";

const paymentColors = {
  CASH: "#29483C",
  TRANSFER: "#D9E9D8",
  QRIS: "#172D28",
};

export function SalesTrendChart({ data }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 12, right: 12, left: 4, bottom: 0 }}>
          <CartesianGrid stroke="#D9E9D8" strokeDasharray="4 4" />
          <XAxis
            dataKey="date"
            tick={{ fill: "#858B86", fontSize: 12 }}
            tickFormatter={(value) => value.slice(5)}
          />
          <YAxis
            tick={{ fill: "#858B86", fontSize: 12 }}
            tickFormatter={(value) =>
              new Intl.NumberFormat("id-ID", {
                notation: "compact",
                maximumFractionDigits: 1,
              }).format(value)
            }
          />
          <Tooltip
            formatter={(value) => formatCurrency(value)}
            labelFormatter={(value) => `Tanggal ${value}`}
          />
          <Line
            type="monotone"
            dataKey="revenue"
            name="Pendapatan"
            stroke="#29483C"
            strokeWidth={3}
            dot={{ fill: "#172D28", r: 3 }}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PaymentSummaryChart({ data }) {
  const populatedData = data.filter((item) => item.amount > 0);

  if (populatedData.length === 0) {
    return null;
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={populatedData}
            dataKey="amount"
            nameKey="method"
            cx="50%"
            cy="50%"
            innerRadius={55}
            outerRadius={90}
            paddingAngle={3}
          >
            {populatedData.map((item) => (
              <Cell
                key={item.method}
                fill={paymentColors[item.method] ?? "#858B86"}
              />
            ))}
          </Pie>
          <Tooltip formatter={(value) => formatCurrency(value)} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
