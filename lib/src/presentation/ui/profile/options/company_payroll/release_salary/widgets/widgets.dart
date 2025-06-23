import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/no_data_widget.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/logic/release_salary_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/logic/release_salary_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/logic/release_salary_state.dart';
import 'package:security_saas/src/utils/enum.dart';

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
                    labelText: AppLocalizations.of(context).month,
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
                    hintText: AppLocalizations.of(context).selectMonth,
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
                    labelText: AppLocalizations.of(context).year,
                    dropDownPadding: false,
                    items: yearList,
                    value: state.yearValue,
                    onChanged: (value) {
                      context.read<ReleaseSalaryBloc>().add(YearEvent(value.toString()));
                      final month =
                          Month.values.firstWhereOrNull((element) => element.label.toString() == state.month)?.value;
                      context.read<ReleaseSalaryBloc>().add(GetMonthlyPayrollEvent(month: month, year: value.toInt()));
                    },
                    hintText: AppLocalizations.of(context).selectYear,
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
              return  Center(child: NoDataWidget(title: AppLocalizations.of(context).noPaySlipFound));
            }
            final joinDate = state.data?.guard?.guardDetails?.joinDate;
            final now = DateTime.now();
            DateTime currentDateOnly = DateTime(now.year, now.month, now.day);
            DateTime joinDateOnly = DateTime(joinDate?.year ?? 0, joinDate?.month ?? 0, joinDate?.day ?? 0);
            DateTime previousMonthStart = DateTime(now.year, now.month - 1, 1);

            if (joinDateOnly.isAfter(currentDateOnly)) {
              return Center(
                child: Column(
                  children: [
                    Gap(context.height / 5.5),
                    NoDataWidget(title: AppLocalizations.of(context).theUserIsNotCurrentlyJoined),
                  ],
                ),
              );
            } else if (joinDateOnly.isAfter(previousMonthStart)) {
              return Center(
                child: Column(
                  children: [
                    Gap(context.height / 5.5),
                    NoDataWidget(title: AppLocalizations.of(context).salarySlipNotFound),
                  ],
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
                        '${AppLocalizations.of(context).payslip} ${state.month} ${state.yearValue}',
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
                              title: AppLocalizations.of(context).empNumber,
                              subTitle: state.data?.guard?.guardDetails?.guardNumber ?? '',
                            ),
                          ),
                          Expanded(
                            child: GuardColumn(
                              title: AppLocalizations.of(context).dateJoined,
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
                              title: AppLocalizations.of(context).jobTitle,
                              subTitle: state.data?.guard?.guardDetails?.guardType?.title ?? '',
                            ),
                          ),
                          Expanded(child: GuardColumn(title: AppLocalizations.of(context).email, subTitle: state.data?.guard?.email ?? '')),
                        ],
                      ),
                      const Gap(Spacing.small),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(child: GuardColumn(title: AppLocalizations.of(context).mobile, subTitle: state.data?.guard?.mobile ?? '')),
                          Expanded(
                            child: GuardColumn(
                              title: AppLocalizations.of(context).accountHolder,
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
                              title: AppLocalizations.of(context).bankName,
                              subTitle: state.data?.payrollSetting?.bankDetails?.bankName ?? '',
                            ),
                          ),
                          Expanded(
                            child: GuardColumn(
                              title: AppLocalizations.of(context).bankSwiftCode,
                              subTitle: state.data?.payrollSetting?.bankDetails?.swiftCode ?? '',
                            ),
                          ),
                        ],
                      ),
                      const Gap(Spacing.small),
                      GuardColumn(
                        title: AppLocalizations.of(context).accountNo,
                        subTitle: state.data?.payrollSetting?.bankDetails?.accountNumber ?? '',
                      ),
                      const CommonDivider(paddingSize: Spacing.medium),
                      Text(
                        AppLocalizations.of(context).salaryDetails,
                        style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                      ),
                      const CommonDivider(paddingSize: Spacing.medium),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: GuardColumn(
                              title: AppLocalizations.of(context).totalWorkingDays,
                              subTitle: '${state.data?.summary?.totalWorkingDays ?? ''}',
                              style: context.textTheme.bodyMedium?.copyWith(
                                color: context.colorScheme.surfaceContainerHigh,
                              ),
                              subTitleStyle: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                            ),
                          ),
                          Expanded(
                            child: GuardColumn(
                              title: AppLocalizations.of(context).holidays,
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
                              title: AppLocalizations.of(context).totalPresentDays,
                              subTitle: '${state.data?.summary?.totalPresentDays ?? ''}',
                              style: context.textTheme.bodyMedium?.copyWith(
                                color: context.colorScheme.surfaceContainerHigh,
                              ),
                              subTitleStyle: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                            ),
                          ),
                          Expanded(
                            child: GuardColumn(
                              title: AppLocalizations.of(context).lossOfPayDays,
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
                      Text(AppLocalizations.of(context).earnings, style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
                      const CommonDivider(paddingSize: Spacing.medium),
                      EarningRow(title: AppLocalizations.of(context).basicWage, subTitle: '${state.data?.payrollSetting?.basicWage ?? ' - '}'),
                      EarningRow(title: AppLocalizations.of(context).grossWage, subTitle: '${state.data?.payrollSetting?.grossWage ?? ''}'),
                      EarningRow(title: AppLocalizations.of(context).netWage, subTitle: '${state.data?.payrollSetting?.netWage ?? ''}'),
                      EarningRow(
                        title: AppLocalizations.of(context).presentdaysWage,
                        subTitle: '${state.data?.payrollSummary?.presentDaysWage ?? ''}',
                      ),
                      EarningRow(
                        title: AppLocalizations.of(context).overtimeAmount,
                        subTitle: '${state.data?.payrollSummary?.overTimeAmount ?? ''}',
                      ),
                      EarningRow(title: AppLocalizations.of(context).bonus, subTitle: '${state.data?.bonus ?? ''}'),
                      EarningRow(
                        title: AppLocalizations.of(context).unpaidLeaveCut,
                        subTitle: '${state.data?.payrollSummary?.unpaidLeaveCut ?? ''}',
                      ),
                      const Gap(Spacing.medium),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          
                          Text(
                            '${AppLocalizations.of(context).payableSalary}:',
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
                    TextSpan(
                      text: '*${AppLocalizations.of(context).note}: ',
                      style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                    ),
                    TextSpan(
                      text: '${AppLocalizations.of(context).allAmountsDisplayedInThisPayslipAreIn} ',
                      style: context.textTheme.bodyMedium,
                    ),
                    TextSpan(
                      text: AppLocalizations.of(context).usd,
                      style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                    ),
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
