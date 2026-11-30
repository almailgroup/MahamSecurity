import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/no_data_widget.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/logic/release_salary_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/logic/release_salary_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/logic/release_salary_state.dart';
import 'package:security_saas/src/utils/enum.dart';

class ReleaseSalaryArgs {
  final String? guardId;
  final int? assigneeUserType;

  const ReleaseSalaryArgs({this.guardId, this.assigneeUserType});

  Map<String, dynamic> toMap() {
    return {'guardId': guardId, 'assigneeUserType': assigneeUserType};
  }

  factory ReleaseSalaryArgs.fromMap(Map<String, dynamic> map) {
    return ReleaseSalaryArgs(
      guardId: map['guardId'] as String?,
      assigneeUserType: map['assigneeUserType'] as int?,
    );
  }
}

List<String> getMonthsBetween(DateTime joinDate, int selectedYear, DateTime nowDate) {
  final now = nowDate;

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
    final l10n = context.localizations;
    return Column(
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            BlocSelector<
              ReleaseSalaryBloc,
              ReleaseSalaryState,
              ({
                String month,
                MonthlyPayrollSummaryData? data,
                String year,
                GuardResponseData? guardResponseData,
                bool? isLoading,
              })
            >(
              selector: (state) => (
                month: state.monthValue ?? '',
                data: state.monthlyPayrollSummaryData,
                year: state.yearValue.toString(),
                guardResponseData: state.guardResponseData,
                isLoading: state.isLoading,
              ),
              builder: (context, state) {
                final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
                final joinDate = state.guardResponseData?.guard?.joinDate?.toCompanyTimeZone(timezone);
                final deleteDate = state.data?.deletedAt;
                final now = getTimezoneCurrentDate(timezone);
                DateTime currentDateOnly = DateTime(now.year, now.month, now.day);
                DateTime joinDateOnly = DateTime(joinDate?.year ?? 0, joinDate?.month ?? 0, joinDate?.day ?? 0);
                DateTime previousMonthStart = DateTime(now.year, now.month - 1, 1);
                if ((joinDateOnly.isAfter(currentDateOnly) &&
                    state.guardResponseData?.isDeleted == 1 &&
                    state.guardResponseData?.deletedAt != null)) {
                  return const SizedBox.shrink();
                } else if (joinDateOnly.isAfter(currentDateOnly)) {
                  return const SizedBox.shrink();
                } else if (joinDateOnly.isAfter(previousMonthStart)) {
                  return const SizedBox.shrink();
                }
                final joinMonth = state.data?.guard?.guardDetails?.joinDate?.toCompanyTimeZone(timezone);
                final isDeleted = state.data?.isDeleted;
                final isDeletedDate = DateTime(deleteDate?.year ?? 0, deleteDate?.month ?? 0, deleteDate?.day ?? 0);

                final monthList = getMonthsBetween(
                  joinMonth ?? now,
                  state.year.toInt(),
                  (isDeleted != 1 && deleteDate == null) ? now : isDeletedDate,
                );
                if (state.isLoading ?? false) return const SizedBox.shrink();
                return Expanded(
                  child: CustomDropDown(
                    key: ValueKey(monthList.length),
                    labelText: l10n.month,
                    dropDownPadding: false,
                    items: monthList,
                    value: state.month,
                    onChanged: (value) {
                      context.read<ReleaseSalaryBloc>().add(MonthEvent(value.toString()));
                      final month = Month.values
                          .firstWhereOrNull((element) => element.label.toString() == value)
                          ?.value;
                      context.read<ReleaseSalaryBloc>().add(
                        GetMonthlyPayrollEvent(month: month, year: state.year.toInt()),
                      );
                    },
                    hintText: l10n.selectMonth,
                  ),
                );
              },
            ),
            const Gap(Spacing.medium),
            BlocSelector<
              ReleaseSalaryBloc,
              ReleaseSalaryState,
              ({
                String yearValue,
                MonthlyPayrollSummaryData? data,
                String month,
                GuardResponseData? guardResponseData,
                bool? isLoading,
              })
            >(
              selector: (state) => (
                yearValue: state.yearValue ?? '',
                data: state.monthlyPayrollSummaryData,
                month: state.monthValue.toString(),
                guardResponseData: state.guardResponseData,
                isLoading: state.isLoading,
              ),
              builder: (context, state) {
                final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
                final joinDate = state.guardResponseData?.guard?.joinDate?.toCompanyTimeZone(timezone);
                final now = getTimezoneCurrentDate(timezone);
                DateTime currentDateOnly = DateTime(now.year, now.month, now.day);
                DateTime joinDateOnly = DateTime(joinDate?.year ?? 0, joinDate?.month ?? 0, joinDate?.day ?? 0);
                DateTime previousMonthStart = DateTime(now.year, now.month - 1, 1);
                if (joinDateOnly.isAfter(currentDateOnly) &&
                    state.guardResponseData?.isDeleted == 1 &&
                    state.guardResponseData?.deletedAt != null) {
                  return const SizedBox.shrink();
                } else if (joinDateOnly.isAfter(currentDateOnly)) {
                  return const SizedBox.shrink();
                } else if (joinDateOnly.isAfter(previousMonthStart)) {
                  return const SizedBox.shrink();
                }
                final joinYear = state.data?.guard?.guardDetails?.joinDate?.toCompanyTimeZone(timezone).year;
                final nowYear = getTimezoneCurrentDate(timezone).year;
                final yearList = getYearsBetween(joinYear, nowYear);
                if (state.isLoading ?? false) return const SizedBox.shrink();
                return Expanded(
                  child: CustomDropDown(
                    key: ValueKey(yearList.length),
                    labelText: l10n.year,
                    dropDownPadding: false,
                    items: yearList,
                    value: state.yearValue,
                    onChanged: (value) {
                      context.read<ReleaseSalaryBloc>().add(YearEvent(value.toString()));
                      final month = Month.values
                          .firstWhereOrNull((element) => element.label.toString() == state.month)
                          ?.value;
                      context.read<ReleaseSalaryBloc>().add(GetMonthlyPayrollEvent(month: month, year: value.toInt()));
                    },
                    hintText: l10n.selectYear,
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
          ({
            String yearValue,
            MonthlyPayrollSummaryData? data,
            String month,
            bool isLoading,
            GuardResponseData? guardResponseData,
          })
        >(
          selector: (state) => (
            yearValue: state.yearValue ?? '',
            data: state.monthlyPayrollSummaryData,
            month: state.monthValue.toString(),
            isLoading: state.isLoading ?? true,
            guardResponseData: state.guardResponseData,
          ),
          builder: (context, state) {
            if (state.isLoading) {
              return const PaySlipShimmer();
            }
            if (state.data == null) {
              return Center(child: NoDataWidget(title: l10n.noPaySlipFound));
            }
            final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
            final joinDate = state.guardResponseData?.guard?.joinDate?.toCompanyTimeZone(timezone);
            final now = getTimezoneCurrentDate(timezone);
            DateTime currentDateOnly = DateTime(now.year, now.month, now.day);
            DateTime joinDateOnly = DateTime(joinDate?.year ?? 0, joinDate?.month ?? 0, joinDate?.day ?? 0);
            DateTime previousMonthStart = DateTime(now.year, now.month - 1, 1);
            if (!(state.data?.isSalaryGiven ?? false)) {
              if (joinDateOnly.isAfter(currentDateOnly) &&
                  state.guardResponseData?.isDeleted == 1 &&
                  state.guardResponseData?.deletedAt != null) {
                return Center(
                  child: Column(
                    children: [
                      Gap(context.height / 5.5),
                      NoSalaryDataWidgets(
                        title: l10n.noSalaryData,
                        subTitle: l10n.employeeJoiningDateIsAfterTodayDateDesc(
                          '${state.guardResponseData?.deletedAt?.convertUtcToZone(timezone, 'MMM dd, yyyy')}',
                          '${state.guardResponseData?.guard?.joinDate?.convertUtcToZone(timezone, 'MMM dd, yyyy')}',
                        ),
                        guardName: state.guardResponseData?.name ?? '',
                        guardEmail: state.guardResponseData?.email ?? '',
                        joinDate:
                            state.guardResponseData?.guard?.joinDate?.convertUtcToZone(timezone, 'dd MMM, yyyy') ?? '',
                      ),
                    ],
                  ),
                );
              } else if (joinDateOnly.isAfter(currentDateOnly)) {
                return Center(
                  child: Column(
                    children: [
                      Gap(context.height / 5.5),
                      NoSalaryDataWidgets(
                        title: l10n.noSalaryData,
                        subTitle: l10n.thisEmployeeHasNotJoinedYetSoNoSalaryData(
                          '${state.guardResponseData?.guard?.joinDate?.convertUtcToZone(timezone, 'MMM dd, yyyy')}',
                        ),
                        guardName: state.guardResponseData?.name ?? '',
                        guardEmail: state.guardResponseData?.email ?? '',
                        joinDate:
                            state.guardResponseData?.guard?.joinDate?.convertUtcToZone(timezone, 'dd MMM, yyyy') ?? '',
                      ),
                    ],
                  ),
                );
              } else if (joinDateOnly.isAfter(previousMonthStart)) {
                return Center(
                  child: Column(
                    children: [
                      Gap(context.height / 5.5),
                      NoDataWidget(
                        title: l10n.salarySlipNotFound,
                        subTitle: l10n.thisEmployeeJoinedRecentlySoNoSalaryDataIsAvailable,
                      ),
                    ],
                  ),
                );
              } else if (!(state.data?.isEligibleForSalary ?? false) &&
                  (state.data?.salarySetting?.days != null) &&
                  state.data?.deletedDayOfMonth != null) {
                return Center(
                  child: Column(
                    children: [
                      Gap(context.height / 5.5),
                      NoSalaryDataWidgets(
                        title: l10n.noPaySlipFound,
                        subTitle: l10n.theEmployeeWasDeletedAfterCompletingJustStatedDataDeletedDayOfMonthOf(
                          state.data?.deletedDayOfMonth ?? 0,
                          state.data?.salarySetting?.days ?? 0,
                        ),
                      ),
                    ],
                  ),
                );
              } else {
                return Center(
                  child: Column(
                    children: [
                      Gap(context.height / 5.5),
                      NoSalaryDataWidgets(
                        title: l10n.noPaySlipFound,
                        subTitle: l10n.payslipWillBeAvailableOnceTheSalaryIsReleased,
                      ),
                    ],
                  ),
                );
              }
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
                        '${l10n.payslip} ${state.month} ${state.yearValue}',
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
                              title: l10n.empNumber,
                              subTitle: state.data?.guard?.guardDetails?.guardNumber ?? '',
                            ),
                          ),
                          Expanded(
                            child: GuardColumn(
                              title: l10n.dateJoined,
                              subTitle:
                                  state.data?.guard?.guardDetails?.joinDate?.convertUtcToZone(timezone, 'yyyy-MM-dd') ??
                                  '',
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
                              title: l10n.jobTitle,
                              subTitle: state.data?.guard?.guardDetails?.guardType?.title ?? '',
                            ),
                          ),
                          Expanded(
                            child: GuardColumn(title: l10n.email, subTitle: state.data?.guard?.email ?? ''),
                          ),
                        ],
                      ),
                      const Gap(Spacing.small),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: GuardColumn(title: l10n.mobile, subTitle: state.data?.guard?.mobile ?? ''),
                          ),
                          Expanded(
                            child: GuardColumn(
                              title: l10n.accountHolder,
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
                              title: l10n.bankName,
                              subTitle: state.data?.payrollSetting?.bankDetails?.bankName ?? '',
                            ),
                          ),
                          Expanded(
                            child: GuardColumn(
                              title: l10n.bankSwiftCode,
                              subTitle: state.data?.payrollSetting?.bankDetails?.swiftCode ?? '',
                            ),
                          ),
                        ],
                      ),
                      const Gap(Spacing.small),
                      GuardColumn(
                        title: l10n.accountNo,
                        subTitle: state.data?.payrollSetting?.bankDetails?.accountNumber ?? '',
                      ),
                      const CommonDivider(paddingSize: Spacing.medium),
                      Text(
                        l10n.salaryDetails,
                        style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                      ),
                      const CommonDivider(paddingSize: Spacing.medium),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: GuardColumn(
                              title: l10n.totalWorkingDays,
                              subTitle: '${state.data?.summary?.totalWorkingDays ?? ''}',
                            ),
                          ),
                          Expanded(
                            child: GuardColumn(
                              title: l10n.holidays,
                              subTitle: '${state.data?.summary?.totalHolidays ?? ''}',
                            ),
                          ),
                        ],
                      ),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: GuardColumn(
                              title: l10n.totalPresentDays,
                              subTitle: '${state.data?.summary?.totalPresentDays ?? ''}',
                            ),
                          ),
                          Expanded(
                            child: GuardColumn(
                              title: l10n.lossOfPayDays,
                              subTitle: '${state.data?.summary?.leaves?.unpaid ?? ''}',
                            ),
                          ),
                        ],
                      ),
                      const CommonDivider(paddingSize: Spacing.medium),
                      Text(l10n.earnings, style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
                      const CommonDivider(paddingSize: Spacing.medium),
                      EarningRow(
                        title: l10n.basicWage,
                        style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                        subTitle: _payslipCurrency(state.data?.payrollSetting?.basicWage ?? 0, showDecimal: true),
                      ),
                      EarningRow(
                        title: l10n.grossWage,
                        style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                        subTitle: _payslipCurrency(state.data?.payrollSetting?.grossWage ?? 0, showDecimal: true),
                      ),
                      EarningRow(
                        title: l10n.netWage,
                        style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                        subTitle: _payslipCurrency(state.data?.payrollSetting?.netWage ?? 0, showDecimal: true),
                      ),
                      EarningRow(
                        title: l10n.presentdaysWage,
                        style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                        subTitle: _payslipCurrency(state.data?.payrollSummary?.presentDaysWage ?? 0, showDecimal: true),
                      ),
                      EarningRow(
                        title: l10n.overtimeAmount,
                        style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                        subTitle: _payslipCurrency(state.data?.payrollSummary?.overTimeAmount ?? 0, showDecimal: true),
                      ),
                      EarningRow(
                        title: l10n.bonus,
                        style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                        subTitle: _payslipCurrency(state.data?.bonus ?? 0, showDecimal: true),
                      ),
                      if ((state.data?.bonusNote ?? '').trim().isNotEmpty)
                        EarningRow(
                          title: l10n.bonusNote,
                          style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                          subTitle: state.data?.bonusNote ?? '',
                        ),
                      EarningRow(
                        title: l10n.penaltyDeduction,
                        style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                        subTitle: _payslipCurrency(
                          state.data?.payrollSummary?.penaltyDeductions ?? 0,
                          showDecimal: true,
                        ),
                      ),
                      EarningRow(
                        title: l10n.unpaidLeaveCut,
                        style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                        subTitle: _payslipCurrency(state.data?.payrollSummary?.unpaidLeaveCut ?? 0, showDecimal: true),
                      ),
                      const Gap(Spacing.medium),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            '${l10n.payableSalary}:',
                            style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                          ),
                          Text(
                            _payslipCurrency(state.data?.payrollSummary?.netSalary ?? 0, showDecimal: true),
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
                      text: '*${l10n.note}: ',
                      style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                    ),
                    TextSpan(
                      text: '${l10n.allAmountsDisplayedInThisPayslipAreIn} ',
                      style: context.textTheme.bodyMedium,
                    ),
                    TextSpan(
                      text: 'KWD',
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

  String _payslipCurrency(num? value, {bool showDecimal = false}) {
    if (value == null) return showDecimal ? 'KWD 0.0' : 'KWD 0';
    if (showDecimal) return 'KWD ${value.toStringAsFixed(2)}';
    return 'KWD $value';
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
  final TextStyle? style;

  const EarningRow({super.key, required this.title, required this.subTitle, this.style});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Flexible(child: Text('$title:', style: style ?? context.textTheme.bodyMedium)),
        Flexible(child: Text(subTitle)),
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

class NoSalaryDataWidgets extends StatelessWidget {
  final String title;
  final String subTitle;
  final String? guardName;
  final String? guardEmail;
  final String? joinDate;

  const NoSalaryDataWidgets({
    super.key,
    required this.title,
    required this.subTitle,
    this.guardName,
    this.guardEmail,
    this.joinDate,
  });

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return Container(
      padding: PaddingValue.medium,
      decoration: BoxDecoration(
        borderRadius: ShapeBorderRadius.medium,
        color: context.colorScheme.primary.applyOpacity(0.04),
        border: Border.all(color: context.colorScheme.primary.applyOpacity(0.1)),
      ),
      child: Column(
        children: [
          Container(
            padding: const EdgeInsetsDirectional.all(Spacing.normal),
            decoration: BoxDecoration(borderRadius: ShapeBorderRadius.xxLarge, color: context.colorScheme.onPrimary),
            child: SvgImageFromAsset(SvgIcons.icnInfo, color: context.colorScheme.primary, height: 30),
          ),
          const Gap(Spacing.medium),
          Text(title, style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
          const Gap(Spacing.medium),
          Padding(
            padding: const EdgeInsetsGeometry.symmetric(horizontal: Spacing.medium),
            child: LinkText(
              textAlign: TextAlign.center,
              spans: [
                TextSpan(
                  text: subTitle,
                  style: TextStyle(
                    height: 1.5,
                    color: context.colorScheme.outline,
                    fontSize: 12,
                    fontWeight: FontWeight.w300,
                  ),
                ),
              ],
            ),
          ),
          if (guardName != null) ...[
            const Gap(Spacing.small),
            Text(
              guardName ?? '',
              style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.primary, fontSize: 12),
            ),
          ],
          if (guardEmail != null) ...[
            const Gap(Spacing.xSmall),
            Text(
              '($guardEmail)',
              style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.primary, fontSize: 12),
            ),
          ],
          if (joinDate != null) ...[
            const Gap(Spacing.small),
            Container(
              padding: const EdgeInsetsGeometry.symmetric(vertical: Spacing.small, horizontal: Spacing.normal),
              decoration: BoxDecoration(borderRadius: ShapeBorderRadius.small, color: context.colorScheme.onPrimary),
              child: LinkText(
                textAlign: TextAlign.center,
                spans: [
                  TextSpan(
                    text: l10n.employeeJoiningDate,
                    style: TextStyle(color: context.colorScheme.onSurface, fontWeight: FontWeight.w500, fontSize: 11),
                  ),
                  TextSpan(
                    text: joinDate,
                    style: TextStyle(color: context.colorScheme.primary, fontWeight: FontWeight.w500, fontSize: 11),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}
