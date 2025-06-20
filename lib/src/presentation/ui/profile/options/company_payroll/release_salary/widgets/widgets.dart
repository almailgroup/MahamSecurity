import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/no_data_widget.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/logic/release_salary_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/logic/release_salary_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/logic/release_salary_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/log.dart';

class ReleaseSalaryArgs {
  final String? guardId;

  const ReleaseSalaryArgs({this.guardId});

  Map<String, dynamic> toMap() {
    return {'guardId': guardId};
  }

  factory ReleaseSalaryArgs.fromMap(Map<String, dynamic> map) {
    return ReleaseSalaryArgs(guardId: map['guardId'] as String);
  }
}

// List<String> getMonthsBetween(int? joinMonth, int nowMonth) {
//   if (joinMonth == null || joinMonth >= nowMonth) return [];
//
//   return List.generate(nowMonth - joinMonth, (index) => DateFormat.MMMM().format(DateTime(0, joinMonth + index)));
// }

List<String> getMonthsBetween(DateTime joinDate, int selectedYear) {
  final now = DateTime.now();

  // If selected year is before join year or after current year, return empty
  if (selectedYear < joinDate.year || selectedYear > now.year) return [];

  int startMonth = 1;
  int endMonth = 12;

  if (selectedYear == joinDate.year) {
    // Start from join month
    startMonth = joinDate.month;
  }

  if (selectedYear == now.year) {
    // End at previous month (exclude current)
    endMonth = now.month - 1;
  }

  if (startMonth > endMonth) return []; // No valid months to show

  return List.generate(
    endMonth - startMonth + 1,
        (index) => DateFormat.MMMM().format(DateTime(selectedYear, startMonth + index)),
  );
}

List<String> getYearsBetween(int? joinYear, int nowYear) {
  if (joinYear == null || joinYear > nowYear) return [];

  return List.generate(nowYear - joinYear + 1, (index) => DateFormat.y().format(DateTime(joinYear + index)));
}

class ReleaseSalaryContain extends StatelessWidget {
  const ReleaseSalaryContain({super.key});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            BlocSelector<
              ReleaseSalaryBloc,
              ReleaseSalaryState,
              ({String month, MonthlyPayrollSummaryData? data, String year})
            >(
              selector:
                  (state) => (
                    month: state.monthValue ?? '',
                    data: state.monthlyPayrollSummaryData,
                    year: state.yearValue.toString(),
                  ),
              builder: (context, state) {
                Log.debug('month===>${state.month}');
                final joinDate = state.data?.guard?.guardDetails?.joinDate;
                final now = DateTime.now();
                DateTime currentDateOnly = DateTime(now.year, now.month, now.day);
                DateTime joinDateOnly = DateTime(joinDate?.year ?? 0, joinDate?.month ?? 0, joinDate?.day ?? 0);
                DateTime previousMonthStart = DateTime(now.year, now.month - 1, 1);

                if (joinDateOnly.isAfter(currentDateOnly)) {
                  return const SizedBox.shrink();
                } else if (joinDateOnly.isAfter(previousMonthStart)) {
                  return const SizedBox.shrink();
                }
                final joinMonth = state.data?.guard?.guardDetails?.joinDate;
                final monthList = getMonthsBetween(joinMonth ?? now, state.year.toInt());

                return Expanded(
                  child: CustomDropDown(
                    key: ValueKey(monthList.length),
                    labelText: 'Month',
                    dropDownPadding: false,
                    items: monthList,
                    value: state.month,
                    onChanged: (value) {
                      context.read<ReleaseSalaryBloc>().add(MonthEvent(value.toString()));
                      final month =
                          Month.values.firstWhereOrNull((element) => element.label.toString() == value)?.value;
                      context.read<ReleaseSalaryBloc>().add(
                        GetMonthlyPayrollEvent(month: month, year: state.year.toInt()),
                      );
                    },
                    hintText: 'Select month',
                  ),
                );
              },
            ),
            const Gap(Spacing.medium),
            BlocSelector<
              ReleaseSalaryBloc,
              ReleaseSalaryState,
              ({String yearValue, MonthlyPayrollSummaryData? data, String month})
            >(
              selector:
                  (state) => (
                    yearValue: state.yearValue ?? '',
                    data: state.monthlyPayrollSummaryData,
                    month: state.monthValue.toString(),
                  ),
              builder: (context, state) {
                final joinDate = state.data?.guard?.guardDetails?.joinDate;
                final now = DateTime.now();
                DateTime currentDateOnly = DateTime(now.year, now.month, now.day);
                DateTime joinDateOnly = DateTime(joinDate?.year ?? 0, joinDate?.month ?? 0, joinDate?.day ?? 0);
                DateTime previousMonthStart = DateTime(now.year, now.month - 1, 1);

                if (joinDateOnly.isAfter(currentDateOnly)) {
                  return const SizedBox.shrink();
                } else if (joinDateOnly.isAfter(previousMonthStart)) {
                  return const SizedBox.shrink();
                }
                final joinYear = state.data?.guard?.guardDetails?.joinDate?.year;
                final nowYear = DateTime.now().year;
                final yearList = getYearsBetween(joinYear, nowYear);
                return Expanded(
                  child: CustomDropDown(
                    key: ValueKey(yearList.length),
                    labelText: 'Year',
                    dropDownPadding: false,
                    items: yearList,
                    value: state.yearValue,
                    onChanged: (value) {
                      context.read<ReleaseSalaryBloc>().add(YearEvent(value.toString()));
                      final month =
                          Month.values.firstWhereOrNull((element) => element.label.toString() == state.month)?.value;
                      context.read<ReleaseSalaryBloc>().add(GetMonthlyPayrollEvent(month: month, year: value.toInt()));
                    },
                    hintText: 'Select year',
                  ),
                );
              },
            ),
          ],
        ),
        const Gap(Spacing.large),

        BlocSelector<
          ReleaseSalaryBloc,
          ReleaseSalaryState,
          ({String yearValue, MonthlyPayrollSummaryData? data, String month, bool isLoading})
        >(
          selector:
              (state) => (
                yearValue: state.yearValue ?? '',
                data: state.monthlyPayrollSummaryData,
                month: state.monthValue.toString(),
                isLoading: state.isLoading ?? true,
              ),
          builder: (context, state) {
            if (state.data == null) {
              if (state.isLoading) {
                return const PaySlipShimmer();
              }
              return const Center(child: NoDataWidget(title: 'No Pay Slip Found'));
            }
            final joinDate = state.data?.guard?.guardDetails?.joinDate;
            final now = DateTime.now();
            DateTime currentDateOnly = DateTime(now.year, now.month, now.day);
            DateTime joinDateOnly = DateTime(joinDate?.year ?? 0, joinDate?.month ?? 0, joinDate?.day ?? 0);
            DateTime previousMonthStart = DateTime(now.year, now.month - 1, 1);

            if (joinDateOnly.isAfter(currentDateOnly)) {
              return Center(
                child: Column(
                  children: [Gap(context.height / 5.5), const NoDataWidget(title: 'The user is not currently joined.')],
                ),
              );
            } else if (joinDateOnly.isAfter(previousMonthStart)) {
              return Center(
                child: Column(
                  children: [Gap(context.height / 5.5), const NoDataWidget(title: 'Salary slip not found.')],
                ),
              );
            }
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                CommonCard(
                  padding: PaddingValue.medium,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Payslip ${state.month} ${state.yearValue}',
                        style: context.textTheme.bodyLarge?.copyWith(fontWeight: FontWeight.w600),
                      ),
                      const Gap(Spacing.large),
                      Text(
                        state.data?.company?.name ?? '',
                        style: context.textTheme.bodyLarge?.copyWith(fontWeight: FontWeight.w600),
                      ),
                      const CommonDivider(paddingSize: Spacing.medium),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: GuardColumn(
                              title: 'EMP Number',
                              subTitle: state.data?.guard?.guardDetails?.guardNumber ?? '',
                            ),
                          ),
                          Expanded(
                            child: GuardColumn(
                              title: 'Date Joined',
                              subTitle: state.data?.guard?.guardDetails?.joinDate?.toLocalString('yyyy-MM-dd') ?? '',
                            ),
                          ),
                        ],
                      ),
                      const Gap(Spacing.small),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: GuardColumn(
                              title: 'Job Title',
                              subTitle: state.data?.guard?.guardDetails?.guardType?.title ?? '',
                            ),
                          ),
                          Expanded(child: GuardColumn(title: 'Email', subTitle: state.data?.guard?.email ?? '')),
                        ],
                      ),
                      const Gap(Spacing.small),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(child: GuardColumn(title: 'Mobile', subTitle: state.data?.guard?.mobile ?? '')),
                          Expanded(
                            child: GuardColumn(
                              title: 'Account Holder',
                              subTitle: state.data?.payrollSetting?.bankDetails?.accountHolderName ?? '',
                            ),
                          ),
                        ],
                      ),
                      const Gap(Spacing.small),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: GuardColumn(
                              title: 'Bank Name',
                              subTitle: state.data?.payrollSetting?.bankDetails?.bankName ?? '',
                            ),
                          ),
                          Expanded(
                            child: GuardColumn(
                              title: 'Bank Swift Code',
                              subTitle: state.data?.payrollSetting?.bankDetails?.swiftCode ?? '',
                            ),
                          ),
                        ],
                      ),
                      const Gap(Spacing.small),
                      GuardColumn(
                        title: 'Account No',
                        subTitle: state.data?.payrollSetting?.bankDetails?.accountNumber ?? '',
                      ),
                      const CommonDivider(paddingSize: Spacing.medium),
                      Text(
                        'Salary Details',
                        style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                      ),
                      const CommonDivider(paddingSize: Spacing.medium),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: GuardColumn(
                              title: 'Total Working Days',
                              subTitle: '${state.data?.summary?.totalWorkingDays ?? ''}',
                              style: context.textTheme.bodyMedium?.copyWith(
                                color: context.colorScheme.surfaceContainerHigh,
                              ),
                              subTitleStyle: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                            ),
                          ),
                          Expanded(
                            child: GuardColumn(
                              title: 'Holidays',
                              subTitle: '${state.data?.summary?.totalHolidays ?? ''}',
                              style: context.textTheme.bodyMedium?.copyWith(
                                color: context.colorScheme.surfaceContainerHigh,
                              ),
                              subTitleStyle: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                            ),
                          ),
                        ],
                      ),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: GuardColumn(
                              title: 'Total Present Days',
                              subTitle: '${state.data?.summary?.totalPresentDays ?? ''}',
                              style: context.textTheme.bodyMedium?.copyWith(
                                color: context.colorScheme.surfaceContainerHigh,
                              ),
                              subTitleStyle: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                            ),
                          ),
                          Expanded(
                            child: GuardColumn(
                              title: 'Loss of pay Days',
                              subTitle: '${state.data?.summary?.leaves?.unpaid ?? ''}',
                              style: context.textTheme.bodyMedium?.copyWith(
                                color: context.colorScheme.surfaceContainerHigh,
                              ),
                              subTitleStyle: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                            ),
                          ),
                        ],
                      ),
                      const CommonDivider(paddingSize: Spacing.medium),
                      Text('Earnings', style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
                      const CommonDivider(paddingSize: Spacing.medium),
                      EarningRow(title: 'Basic Wage', subTitle: '${state.data?.payrollSetting?.basicWage ?? ' - '}'),
                      EarningRow(title: 'Gross Wage', subTitle: '${state.data?.payrollSetting?.grossWage ?? ''}'),
                      EarningRow(title: 'Net Wage', subTitle: '${state.data?.payrollSetting?.netWage ?? ''}'),
                      EarningRow(
                        title: 'PresentDays Wage',
                        subTitle: '${state.data?.payrollSummary?.presentDaysWage ?? ''}',
                      ),
                      EarningRow(
                        title: 'OverTime Amount',
                        subTitle: '${state.data?.payrollSummary?.overTimeAmount ?? ''}',
                      ),
                      EarningRow(title: 'Bonus', subTitle: '${state.data?.bonus ?? ''}'),
                      EarningRow(
                        title: 'Unpaid Leave Cut',
                        subTitle: '${state.data?.payrollSummary?.unpaidLeaveCut ?? ''}',
                      ),
                      const Gap(Spacing.medium),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'Payable Salary:',
                            style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                          ),
                          Text(
                            '\$${state.data?.payrollSummary?.netSalary ?? ''}',
                            style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                const Gap(Spacing.large),
                LinkText(
                  spans: [
                    TextSpan(text: '*Note: ', style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
                    TextSpan(text: 'All amounts displayed in this payslip are in ', style: context.textTheme.bodyMedium),
                    TextSpan(text: 'USD(\$)', style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600))
                  ],
                ),
              ],
            );
          },
        ),
      ],
    );
  }
}

class SalaryRow extends StatelessWidget {
  final String title;
  final String subTitle;

  const SalaryRow({super.key, required this.title, required this.subTitle});

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Text(
            '$title: ',
            style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.surfaceContainerHigh),
          ),
        ),
        Expanded(child: Text(subTitle)),
      ],
    );
  }
}

class PaySlipShimmer extends StatelessWidget {
  const PaySlipShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return const Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        CommonCard(
          child: Column(
            children: [
              Padding(
                padding: EdgeInsetsDirectional.only(start: Spacing.medium, end: Spacing.medium, top: Spacing.medium),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Flexible(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [TextShimmer(width: 100), Gap(Spacing.xSmall), TextShimmer(width: 200)],
                      ),
                    ),
                  ],
                ),
              ),
              Gap(Spacing.small),
            ],
          ),
        ),
        Gap(Spacing.large),
        TextShimmer(width: 100),
        Gap(Spacing.small),
        CommonCard(
          child: Column(
            children: [
              Padding(
                padding: EdgeInsetsDirectional.only(start: Spacing.medium, end: Spacing.medium, top: Spacing.medium),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Flexible(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          TextShimmer(width: 100),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 200),
                          TextShimmer(width: 140),
                          TextShimmer(width: 150),
                          TextShimmer(width: 100),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              Gap(Spacing.small),
            ],
          ),
        ),
        Gap(Spacing.large),
        TextShimmer(width: 100),
        Gap(Spacing.small),
        CommonCard(
          child: Column(
            children: [
              Padding(
                padding: EdgeInsetsDirectional.only(start: Spacing.medium, end: Spacing.medium, top: Spacing.medium),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Flexible(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          TextShimmer(width: 100),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 200),
                          TextShimmer(width: 140),
                          TextShimmer(width: 150),
                          TextShimmer(width: 100),
                          TextShimmer(width: 170),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              Gap(Spacing.small),
            ],
          ),
        ),
        Gap(Spacing.large),
        TextShimmer(width: 100),
        Gap(Spacing.small),
        CommonCard(
          child: Column(
            children: [
              Padding(
                padding: EdgeInsetsDirectional.only(start: Spacing.medium, end: Spacing.medium, top: Spacing.medium),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Flexible(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          TextShimmer(width: 100),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 200),
                          TextShimmer(width: 140),
                          TextShimmer(width: 150),
                          TextShimmer(width: 100),
                          TextShimmer(width: 170),
                          TextShimmer(width: 60),
                          TextShimmer(width: 160),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              Gap(Spacing.small),
            ],
          ),
        ),
      ],
    );
  }
}

class EarningRow extends StatelessWidget {
  final String title;
  final String subTitle;

  const EarningRow({super.key, required this.title, required this.subTitle});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Flexible(child: Text('$title:', style: context.textTheme.bodyMedium)),
        Flexible(child: Text('\$$subTitle')),
      ],
    );
  }
}

class GuardColumn extends StatelessWidget {
  final String title;
  final String subTitle;
  final TextStyle? style;
  final TextStyle? subTitleStyle;

  const GuardColumn({super.key, required this.title, required this.subTitle, this.style, this.subTitleStyle});

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('$title:', style: style ?? context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
        Text(subTitle, style: subTitleStyle),
      ],
    );
  }
}
