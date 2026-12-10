"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface TrendPoint {
  label: string;
  count: number;
}

export interface PassFailPoint {
  name: string;
  value: number;
  color: string;
}

export interface CourseCompletionPoint {
  course: string;
  completionRate: number;
  enrolled: number;
}

interface AdminAnalyticsChartsProps {
  registrationTrends: TrendPoint[];
  submissionTrends: TrendPoint[];
  passFailDistribution: PassFailPoint[];
  courseCompletionRates: CourseCompletionPoint[];
}

const tooltipStyle = {
  backgroundColor: "#091A24",
  border: "1px solid #254457",
  borderRadius: "6px",
  color: "#FFFFFF",
  fontSize: "12px",
};

export function AdminAnalyticsCharts({
  registrationTrends,
  submissionTrends,
  passFailDistribution,
  courseCompletionRates,
}: AdminAnalyticsChartsProps) {
  const hasPassFailData = passFailDistribution.some((d) => d.value > 0);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* User Growth */}
      <Card>
        <CardHeader>
          <CardTitle>User Growth</CardTitle>
          <CardDescription>
            New accounts registered over the last 6 months
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={registrationTrends}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1C3849" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: "#9AAAB6" }}
                  axisLine={{ stroke: "#254457" }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: "#9AAAB6" }}
                  axisLine={{ stroke: "#254457" }}
                  tickLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="count"
                  name="Registrations"
                  stroke="#58A6FF"
                  fill="rgba(88, 166, 255, 0.18)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Assessment Activity */}
      <Card>
        <CardHeader>
          <CardTitle>Assessment Activity</CardTitle>
          <CardDescription>
            Submitted attempts across the last 6 months
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={submissionTrends}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1C3849" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: "#9AAAB6" }}
                  axisLine={{ stroke: "#254457" }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: "#9AAAB6" }}
                  axisLine={{ stroke: "#254457" }}
                  tickLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  dataKey="count"
                  name="Submissions"
                  fill="#58A6FF"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Pass / Fail Distribution */}
      <Card>
        <CardHeader>
          <CardTitle>Pass / Fail Distribution</CardTitle>
          <CardDescription>
            Evaluated outcomes vs pending written reviews
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!hasPassFailData ? (
            <div className="flex h-64 items-center justify-center text-sm text-[#8FA2B0]">
              No assessment results recorded yet.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={passFailDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={84}
                    paddingAngle={2}
                  >
                    {passFailDistribution.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend
                    verticalAlign="bottom"
                    height={32}
                    wrapperStyle={{ color: "#B8C4CC", fontSize: "12px" }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Course Completion Rates */}
      <Card>
        <CardHeader>
          <CardTitle>Course Completion Rates</CardTitle>
          <CardDescription>
            Average learner progress (%) per active course
          </CardDescription>
        </CardHeader>
        <CardContent>
          {courseCompletionRates.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-[#8FA2B0]">
              No courses with enrollments yet.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={courseCompletionRates}
                  layout="vertical"
                  margin={{ top: 8, right: 20, left: 16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1C3849" />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    unit="%"
                    tick={{ fontSize: 12, fill: "#9AAAB6" }}
                    axisLine={{ stroke: "#254457" }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="course"
                    width={120}
                    tick={{ fontSize: 11, fill: "#D4DEE5" }}
                    axisLine={{ stroke: "#254457" }}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar
                    dataKey="completionRate"
                    name="Avg Progress (%)"
                    fill="#B44BD6"
                    radius={[0, 3, 3, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
