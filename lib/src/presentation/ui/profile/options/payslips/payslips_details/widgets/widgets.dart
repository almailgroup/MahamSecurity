import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/slips_details_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/no_data_widget.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/payslips/payslips_details/logic/payslips_details_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/payslips/payslips_details/logic/payslips_details_state.dart';
import 'package:security_saas/src/utils/enum.dart';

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
          ({SlipsDetailsData? data, bool isLoading, PaySlipsDetailsArgs? args})
        >(
          selector: (state) => (data: state.slipsDetailsData, isLoading: state.isLoading ?? true, args: state.args),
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
            final month = Month.values.firstWhereOrNull((element) => element.value == state.args?.month)?.label;
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                CommonCard(
                  padding: PaddingValue.medium,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${l10n.payslip} $month ${state.args?.year}',
                        style: context.textTheme.bodyLarge?.copyWith(fontWeight: FontWeight.w600),
                      ),
                      // const CommonDivider(paddingSize: Spacing.medium),
                      // Text(
                      //   '${state.data?.guard?.name}',
                      //   style: context.textTheme.bodyLarge?.copyWith(fontWeight: FontWeight.w600),
                      // ),
                      const CommonDivider(paddingSize: Spacing.small),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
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
                              subTitle: state.data?.bankDetails?.accountHolderName ?? '',
                            ),
                          ),
                        ],
                      ),
                      const Gap(Spacing.small),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: GuardColumn(title: l10n.bankName, subTitle: state.data?.bankDetails?.bankName ?? ''),
                          ),
                          Expanded(
                            child: GuardColumn(
                              title: l10n.bankSwiftCode,
                              subTitle: state.data?.bankDetails?.swiftCode ?? '',
                            ),
                          ),
                        ],
                      ),
                      const Gap(Spacing.small),
                      GuardColumn(title: l10n.accountNo, subTitle: state.data?.bankDetails?.accountNumber ?? ''),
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
                              title: l10n.actualPayableDays,
                              subTitle: '${state.data?.totalPresentDays ?? ''}',
                              style: context.textTheme.bodyMedium?.copyWith(
                                color: context.colorScheme.surfaceContainerHigh,
                              ),
                              subTitleStyle: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                            ),
                          ),
                          const Gap(Spacing.xSmall),
                          Expanded(
                            child: GuardColumn(
                              title: l10n.holidays,
                              subTitle: '${state.data?.totalHolidays ?? ''}',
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
                              title: l10n.totalWorkingDays,
                              subTitle: '${state.data?.totalWorkingDays ?? ''}',
                              style: context.textTheme.bodyMedium?.copyWith(
                                color: context.colorScheme.surfaceContainerHigh,
                              ),
                              subTitleStyle: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                            ),
                          ),
                          const Gap(Spacing.xSmall),
                          Expanded(
                            child: GuardColumn(
                              title: l10n.lossOfPayDays,
                              subTitle: '${state.data?.leaves?.unpaid ?? ''}',
                              style: context.textTheme.bodyMedium?.copyWith(
                                color: context.colorScheme.surfaceContainerHigh,
                              ),
                              subTitleStyle: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                            ),
                          ),
                        ],
                      ),
                      const CommonDivider(paddingSize: Spacing.medium),
                      Text(l10n.earnings, style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
                      const CommonDivider(paddingSize: Spacing.medium),
                      EarningRow(title: l10n.basicWage, subTitle: '${state.data?.basicWage ?? ' - '}'),
                      EarningRow(title: l10n.grossWage, subTitle: '${state.data?.grossWage ?? ''}'),
                      EarningRow(title: l10n.netWage, subTitle: '${state.data?.netWage ?? ''}'),
                      EarningRow(title: l10n.presentdaysWage, subTitle: '${state.data?.presentDaysWage ?? ''}'),
                      EarningRow(title: l10n.overtimeAmount, subTitle: '${state.data?.overtimeAmount ?? ''}'),
                      EarningRow(title: l10n.bonus, subTitle: '${state.data?.bonus ?? ''}'),
                      EarningRow(title: l10n.leaveDeduction, subTitle: '${state.data?.leaveDeductions ?? ''}'),
                      const Gap(Spacing.medium),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            '${l10n.payableSalary}:',
                            style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                          ),
                          Text(
                            '\$${state.data?.finalSalary ?? ''}',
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
                      text: l10n.usd,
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
