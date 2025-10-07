import React from 'react';
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import moment from "moment";
import { useTranslation } from "@/i18n/client";
import { useParams } from 'next/navigation';
import { formatYear } from '@/utils/numeralUtils';

const chartConfig = {
    packageRevenue: {
        label: "Package Revenue",
        color: "hsl(var(--chart-1))",
    },
} satisfies ChartConfig;

type AreaChartCompoProps = {
    className?: string;
    rightGraph?: any;
    onYearChange: (year: string) => void;
    selectedYear: string;
};

// Helper to localize month short/long names
const getLocalizedMonth = (monthIndex: number, lng: string, format: "MMM" | "MMMM" = "MMM") => {
    return moment().month(monthIndex).format(format);
};

export function AreaChartCompo({ className, rightGraph, onYearChange, selectedYear }: AreaChartCompoProps) {
    const params = useParams() as { lng: string; webUser: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");

    // Generate last 50 years dynamically
    const years = Array.from({ length: 50 }, (_, i) =>
        (moment().year() - i).toString()
    );

    return (
        <Card className={cn("w-full h-full", className)}>
            <CardHeader className="space-y-0">
                <div className="flex justify-between items-center mb-2">
                    <CardTitle>{t("package.package_revenue")}</CardTitle>
                    <Select
                        value={selectedYear}
                        onValueChange={onYearChange}
                    >
                        <SelectTrigger className="w-[120px]">
                            <SelectValue placeholder={t("package.select_year")}>
                                {formatYear(+selectedYear)}
                            </SelectValue>
                        </SelectTrigger>

                        <SelectContent>
                            {years.map((year) => (
                                <SelectItem key={year} value={year}>
                                    {formatYear(+year)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                <CardDescription>
                    {getLocalizedMonth(0, lng)} -{" "}
                    {getLocalizedMonth(11, lng)}{" "}
                    {formatYear(+selectedYear)}
                </CardDescription>
            </CardHeader>
            <CardContent>
                <ChartContainer className="flex items-center justify-center h-full" config={chartConfig}>
                    <AreaChart
                        accessibilityLayer
                        data={rightGraph}
                        margin={{
                            left: 10,
                            right: 10,
                        }}
                    >
                        <CartesianGrid stroke="#00000038" vertical={false} />
                        <XAxis
                            dataKey="month"
                            tickLine={false}
                            axisLine={false}
                            tickMargin={5}
                            tickFormatter={(value) => getLocalizedMonth(value, lng)}
                            interval={0}
                        />
                        <YAxis
                            tickLine={false}
                            axisLine={false}
                            tickMargin={5}
                            tickFormatter={(value) => `$${value}`}
                        />
                        <ChartTooltip
                            cursor={false}
                            content={
                                <ChartTooltipContent
                                    indicator="dot"
                                    valueFormatter={(value) => `$${value}`}
                                    labelFormatter={(value) => getLocalizedMonth(value, lng, "MMMM") || ""} />
                            }
                        />
                        <Area
                            name={t("package.amount")}
                            dataKey="amount"
                            type="monotone"
                            fill="#FBBF24" // Amber (Pending)
                            fillOpacity={0.4}
                            stroke="#D97706" // Darker Amber for contrast
                            stackId="a"
                        />
                    </AreaChart>
                </ChartContainer>
            </CardContent>
        </Card>
    );
}