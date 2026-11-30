import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import 'package:security_saas/src/data/model/slips_details_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/no_data_widget.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/widgets/widgets.dart'
    show PaySlipShimmer;
import 'package:security_saas/src/presentation/ui/profile/options/payslips/payslips_details/logic/payslips_details_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/payslips/payslips_details/logic/payslips_details_state.dart';
import 'package:security_saas/src/utils/enum.dart';

String _payslipTextOrPlaceholder(String? value) {
  final trimmed = value?.trim();
  if (trimmed == null || trimmed.isEmpty) return '—';
  return trimmed;
}

String _payslipCurrency(num? value, {bool showDecimal = false}) {
  if (value == null) return showDecimal ? 'KWD 0.0' : 'KWD 0';
  if (showDecimal) return 'KWD ${value.toStringAsFixed(2)}';
  return 'KWD $value';
}

String _resolvePayslipBankField({
  required String? salaryValue,
  required String? payrollSettingValue,
}) {
  return _payslipTextOrPlaceholder(salaryValue ?? payrollSettingValue);
}

int _actualPayableDays(SlipsDetailsData? data) {
  return data?.totalAttendanceDays ?? data?.totalPresentDays ?? 0;
}

int _lossOfPayDays(SlipsDetailsData? data, MonthlyPayrollSummaryData? summary) {
  return data?.leaves?.unpaid ?? summary?.summary?.leaves?.unpaid ?? 0;
}

TextStyle _payslipSectionTitleStyle(BuildContext context) {
  return context.textTheme.titleSmall?.copyWith(
        fontWeight: FontWeight.w600,
        color: context.colorScheme.onSurface,
      ) ??
      TextStyle(fontWeight: FontWeight.w600, color: context.colorScheme.onSurface);
}

TextStyle _payslipLabelStyle(BuildContext context) {
  return context.textTheme.bodyMedium?.copyWith(
        fontWeight: FontWeight.w500,
        color: context.colorScheme.onSurfaceVariant,
      ) ??
      TextStyle(fontWeight: FontWeight.w500, color: context.colorScheme.onSurfaceVariant);
}

TextStyle _payslipValueStyle(BuildContext context) {
  return context.textTheme.bodyMedium?.copyWith(
        fontWeight: FontWeight.w600,
        color: context.colorScheme.onSurface,
      ) ??
      TextStyle(fontWeight: FontWeight.w600, color: context.colorScheme.onSurface);
}

class _PayslipFieldColumn extends StatelessWidget {
  const _PayslipFieldColumn({required this.title, required this.value});

  final String title;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('$title:', style: _payslipLabelStyle(context)),
        const Gap(Spacing.xSmall),
        Text(value, style: _payslipValueStyle(context)),
      ],
    );
  }
}

class _PayslipEarningRow extends StatelessWidget {
  const _PayslipEarningRow({required this.title, required this.amount});

  final String title;
  final String amount;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: Spacing.xSmall),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(child: Text('$title:', style: _payslipLabelStyle(context))),
          Text(amount, style: _payslipValueStyle(context), textAlign: TextAlign.end),
        ],
      ),
    );
  }
}

class PaySlipsDetailsArgs {
  final String? guardId;
  final int? month;
  final int? year;

  const PaySlipsDetailsArgs({this.guardId, this.month, this.year});

  Map<String, dynamic> toMap() {
    return {'guardId': guardId, 'month': month, 'year': year};
  }

  factory PaySlipsDetailsArgs.fromMap(Map<String, dynamic> map) {
    return PaySlipsDetailsArgs(guardId: map['guardId'] as String, month: map['month'] as int, year: map['year'] as int);
  }
}

class PaySlipDetailsRow extends StatelessWidget {
  final String title;
  final String titleValue;
  final String subTitle;
  final String subTitleValue;

  const PaySlipDetailsRow({
    super.key,
    required this.title,
    required this.subTitle,
    required this.titleValue,
    required this.subTitleValue,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: context.textTheme.labelLarge),
              Text(titleValue),
            ],
          ),
        ),
        const Gap(Spacing.xSmall),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(subTitle, style: context.textTheme.labelLarge),
              Text(subTitleValue),
            ],
          ),
        ),
      ],
    );
  }
}

class ReleaseSalaryContain extends StatelessWidget {
  const ReleaseSalaryContain({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return Column(
      children: [
        BlocSelector<
          PayslipsDetailsBloc,
          PayslipsDetailsState,
          ({SlipsDetailsData? data, MonthlyPayrollSummaryData? payrollSummary, bool isLoading, PaySlipsDetailsArgs? args})
        >(
          selector: (state) => (
            data: state.slipsDetailsData,
            payrollSummary: state.payrollSummary,
            isLoading: state.isLoading ?? true,
            args: state.args,
          ),
          builder: (context, state) {
            if ( /*state.data == null &&*/ state.data?.month == null) {
              if (state.isLoading) {
                return const PaySlipShimmer();
              }
              return Center(
                child: Column(
                  children: [
                    Gap(context.height / 4),
                    NoDataWidget(title: l10n.noPayslipsData, subTitle: l10n.thePayslipForThisMonthIsNotAvailable),
                  ],
                ),
              );
            }
            final monthValue = state.data?.month ?? state.args?.month;
            final yearValue = state.data?.year ?? state.args?.year;
            final month = Month.values.firstWhereOrNull((element) => element.value == monthValue)?.label;
            final data = state.data;
            final payrollSetting = state.payrollSummary?.payrollSetting;
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                CommonCard(
                  padding: PaddingValue.medium,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${l10n.payslip} $month $yearValue',
                        style: context.textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w700,
                          color: context.colorScheme.onSurface,
                        ),
                      ),
                      const CommonDivider(paddingSize: Spacing.medium),
                      _PayslipFieldColumn(
                        title: l10n.email,
                        value: _payslipTextOrPlaceholder(data?.assigneeId?.email),
                      ),
                      const Gap(Spacing.medium),
                      /*Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: _PayslipFieldColumn(
                              title: l10n.mobile,
                              value: _payslipTextOrPlaceholder(data?.guard?.mobile),
                            ),
                          ),
                          const Gap(Spacing.normal),
                          Expanded(
                            child: _PayslipFieldColumn(
                              title: l10n.accountHolder,
                              value: _resolvePayslipBankField(
                                salaryValue: data?.bankDetails?.accountHolderName,
                                payrollSettingValue: payrollSetting?.bankDetails?.accountHolderName,
                              ),
                            ),
                          ),
                        ],
                      ),*/
                      const Gap(Spacing.medium),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: _PayslipFieldColumn(
                              title: l10n.bankName,
                              value: _resolvePayslipBankField(
                                salaryValue: data?.bankDetails?.bankName,
                                payrollSettingValue: payrollSetting?.bankDetails?.bankName,
                              ),
                            ),
                          ),
                          const Gap(Spacing.normal),
                          Expanded(
                            child: _PayslipFieldColumn(
                              title: l10n.bankSwiftCode,
                              value: _resolvePayslipBankField(
                                salaryValue: data?.bankDetails?.swiftCode,
                                payrollSettingValue: payrollSetting?.bankDetails?.swiftCode,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const Gap(Spacing.medium),
                      _PayslipFieldColumn(
                        title: l10n.accountNo,
                        value: _resolvePayslipBankField(
                          salaryValue: data?.bankDetails?.accountNumber,
                          payrollSettingValue: payrollSetting?.bankDetails?.accountNumber,
                        ),
                      ),
                      const Gap(Spacing.medium),
                      const CommonDivider(paddingSize: Spacing.none),
                      const Gap(Spacing.medium),
                      Text(l10n.salaryDetails, style: _payslipSectionTitleStyle(context)),
                      const Gap(Spacing.small),
                      const CommonDivider(paddingSize: Spacing.none),
                      const Gap(Spacing.medium),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: _PayslipFieldColumn(
                              title: l10n.actualPayableDays,
                              value: '${_actualPayableDays(data)}',
                            ),
                          ),
                          const Gap(Spacing.normal),
                          Expanded(
                            child: _PayslipFieldColumn(
                              title: l10n.holidays,
                              value: '${data?.totalHolidays ?? 0}',
                            ),
                          ),
                        ],
                      ),
                      const Gap(Spacing.medium),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: _PayslipFieldColumn(
                              title: l10n.totalWorkingDays,
                              value: '${data?.totalWorkingDays ?? 0}',
                            ),
                          ),
                          const Gap(Spacing.normal),
                          Expanded(
                            child: _PayslipFieldColumn(
                              title: l10n.lossOfPayDays,
                              value: '${_lossOfPayDays(data, state.payrollSummary)}',
                            ),
                          ),
                        ],
                      ),
                      const Gap(Spacing.medium),
                      const CommonDivider(paddingSize: Spacing.none),
                      const Gap(Spacing.medium),
                      Text(l10n.earnings, style: _payslipSectionTitleStyle(context)),
                      const Gap(Spacing.small),
                      const CommonDivider(paddingSize: Spacing.none),
                      const Gap(Spacing.medium),
                      _PayslipEarningRow(title: l10n.basicWage, amount: _payslipCurrency(data?.basicWage, showDecimal: true)),
                      _PayslipEarningRow(title: l10n.grossWage, amount: _payslipCurrency(data?.grossWage, showDecimal: true)),
                      _PayslipEarningRow(title: l10n.netWage, amount: _payslipCurrency(data?.netWage, showDecimal: true)),
                      _PayslipEarningRow(title: l10n.presentdaysWage, amount: _payslipCurrency(data?.presentDaysWage, showDecimal: true)),
                      _PayslipEarningRow(
                        title: l10n.overtimeAmount,
                        amount: _payslipCurrency(data?.overtimeAmount, showDecimal: true),
                      ),
                      _PayslipEarningRow(title: l10n.bonus, amount: _payslipCurrency(data?.bonus, showDecimal: true)),
                      if ((data?.bonusNote ?? '').trim().isNotEmpty)
                        _PayslipEarningRow(title: l10n.bonusNote, amount: data?.bonusNote ?? ''),
                      _PayslipEarningRow(title: l10n.penaltyDeduction, amount: _payslipCurrency(data?.penaltyDeductions, showDecimal: true)),
                      _PayslipEarningRow(title: l10n.leaveDeduction, amount: _payslipCurrency(data?.leaveDeductions, showDecimal: true)),
                      const Gap(Spacing.medium),
                      const CommonDivider(paddingSize: Spacing.none),
                      const Gap(Spacing.medium),
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.symmetric(
                          horizontal: Spacing.normal,
                          vertical: Spacing.small,
                        ),
                        decoration: BoxDecoration(
                          color: context.colorScheme.surfaceContainerHighest.applyOpacity(0.45),
                          borderRadius: ShapeBorderRadius.small,
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              '${l10n.payableSalary}:',
                              style: context.textTheme.titleSmall?.copyWith(
                                fontWeight: FontWeight.w700,
                                color: context.colorScheme.onSurface,
                              ),
                            ),
                            Text(
                              _payslipCurrency(data?.finalSalary, showDecimal: true),
                              style: context.textTheme.titleSmall?.copyWith(
                                fontWeight: FontWeight.w700,
                                color: context.colorScheme.primary,
                              ),
                            ),
                          ],
                        ),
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
}
