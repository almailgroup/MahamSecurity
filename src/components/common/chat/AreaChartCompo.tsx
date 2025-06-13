import React from 'react';
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import moment from "moment";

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

export function AreaChartCompo({ className, rightGraph, onYearChange, selectedYear }: AreaChartCompoProps) {
    const years = Array.from({ length: 50 }, (_, i) =>
        (moment().year() - i).toString()
    );
    
    return (
        <Card className={cn("w-full", className)}>
            <CardHeader className="space-y-0">
                <div className="flex justify-between items-center mb-2">
                    <CardTitle>Package Revenue</CardTitle>
                    <Select
                        value={selectedYear}
                        onValueChange={onYearChange}
                    >
                        <SelectTrigger className="w-[120px]">
                            <SelectValue placeholder="Select Year" />
                        </SelectTrigger>
                        <SelectContent>
                            {years.map((year) => (
                                <SelectItem key={year} value={year}>
                                    {year}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <CardDescription>Jan - Dec {selectedYear}</CardDescription>
            </CardHeader>
            <CardContent>
                <ChartContainer className="" config={chartConfig}>
                    <AreaChart
                        accessibilityLayer
                        data={rightGraph}
                        margin={{
                            left: 10,
                            right: 10,
                        }}
                    >
                        <CartesianGrid vertical={false} />
                        <XAxis
                            dataKey="month"
                            tickLine={false}
                            axisLine={false}
                            tickMargin={5}
                            tickFormatter={(value) => value.slice(0, 3)}
                            interval={0}
                        />
                        <ChartTooltip
                            cursor={false}
                            content={<ChartTooltipContent indicator="dot" />}
                        />
                        <Area
                            dataKey="packageAmount"
                            type="monotone"
                            fill="#FBBF24" // Amber (Pending)
                            fillOpacity={0.4}
                            stroke="#D97706" // Darker Amber for contrast
                            stackId="a"
                        />
                        {/* <Area
                            dataKey="completeConsultation"
                            type="monotone"
                            fill="#10B981" // Emerald Green (Complete)
                            fillOpacity={0.4}
                            stroke="#047857" // Darker Green for contrast
                            stackId="a"
                        />
                        <Area
                            dataKey="cancelledConsultation"
                            type="monotone"
                            fill="#EF4444" // Rose Red (Cancelled)
                            fillOpacity={0.4}
                            stroke="#B91C1C" // Darker Red for contrast
                            stackId="a"
                        /> */}
                    </AreaChart>
                </ChartContainer>
            </CardContent>
        </Card>
    );
}