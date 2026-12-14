"use client";

import {
  Bar,
  BarChart,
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

const colors = ["#29483C", "#D9E9D8", "#172D28", "#858B86"];

export function SalesTrendChart({ data }) {
  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid stroke="#D9E9D8" strokeDasharray="4 4" />
          <XAxis dataKey="period" tick={{ fill: "#858B86", fontSize: 12 }} />
          <YAxis
            tick={{ fill: "#858B86", fontSize: 12 }}
            tickFormatter={(value) =>
              new Intl.NumberFormat("id-ID", {
                notation: "compact",
              }).format(value)
            }
          />
          <Tooltip formatter={(value) => formatCurrency(value)} />
          <Line
            type="monotone"
            dataKey="revenue"
            name="Revenue"
            stroke="#29483C"
            strokeWidth={3}
            dot={{ fill: "#172D28", r: 3 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PaymentDistributionChart({ data }) {
  const populated = data.filter((item) => item.amount > 0);

  if (populated.length === 0) {
    return null;
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={populated}
            dataKey="amount"
            nameKey="method"
            innerRadius={55}
            outerRadius={90}
          >
            {populated.map((item, index) => (
              <Cell
                key={item.method}
                fill={colors[index % colors.length]}
              />
            ))}
          </Pie>
          <Tooltip formatter={(value) => formatCurrency(value)} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryPerformanceChart({ data }) {
  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid stroke="#D9E9D8" strokeDasharray="4 4" />
          <XAxis
            dataKey="categoryName"
            tick={{ fill: "#858B86", fontSize: 12 }}
          />
          <YAxis
            tick={{ fill: "#858B86", fontSize: 12 }}
            tickFormatter={(value) =>
              new Intl.NumberFormat("id-ID", {
                notation: "compact",
              }).format(value)
            }
          />
          <Tooltip formatter={(value) => formatCurrency(value)} />
          <Bar dataKey="revenue" name="Revenue" fill="#29483C" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
