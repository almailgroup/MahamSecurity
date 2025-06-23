import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/slips_details_model.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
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
            children: [Text(title, style: context.textTheme.labelLarge), Text(titleValue)],
          ),
        ),
        const Gap(Spacing.xSmall),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [Text(subTitle, style: context.textTheme.labelLarge), Text(subTitleValue)],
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
                  children: [Gap(context.height / 4), NoDataWidget(title: AppLocalizations.of(context).noPaySlipFound)],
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
                        '${AppLocalizations.of(context).payslip} $month ${state.args?.year}',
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
                            child: GuardColumn(
                              title: AppLocalizations.of(context).email,
                              subTitle: state.data?.guard?.email ?? '',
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
                              title: AppLocalizations.of(context).mobile,
                              subTitle: state.data?.guard?.mobile ?? '',
                            ),
                          ),
                          Expanded(
                            child: GuardColumn(
                              title: AppLocalizations.of(context).accountHolder,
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
                            child: GuardColumn(
                              title: AppLocalizations.of(context).bankName,
                              subTitle: state.data?.bankDetails?.bankName ?? '',
                            ),
                          ),
                          Expanded(
                            child: GuardColumn(
                              title: AppLocalizations.of(context).bankSwiftCode,
                              subTitle: state.data?.bankDetails?.swiftCode ?? '',
                            ),
                          ),
                        ],
                      ),
                      const Gap(Spacing.small),
                      GuardColumn(
                        title: AppLocalizations.of(context).accountNo,
                        subTitle: state.data?.bankDetails?.accountNumber ?? '',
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
                              title: AppLocalizations.of(context).actualPayableDays,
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
                              title: AppLocalizations.of(context).holidays,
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
                              title: AppLocalizations.of(context).totalWorkingDays,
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
                              title: AppLocalizations.of(context).lossOfPayDays,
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
                      Text(
                        AppLocalizations.of(context).earnings,
                        style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                      ),
                      const CommonDivider(paddingSize: Spacing.medium),
                      EarningRow(
                        title: AppLocalizations.of(context).basicWage,
                        subTitle: '${state.data?.basicWage ?? ' - '}',
                      ),
                      EarningRow(
                        title: AppLocalizations.of(context).grossWage,
                        subTitle: '${state.data?.grossWage ?? ''}',
                      ),
                      EarningRow(title: AppLocalizations.of(context).netWage, subTitle: '${state.data?.netWage ?? ''}'),
                      EarningRow(
                        title: AppLocalizations.of(context).presentdaysWage,
                        subTitle: '${state.data?.presentDaysWage ?? ''}',
                      ),
                      EarningRow(
                        title: AppLocalizations.of(context).overtimeAmount,
                        subTitle: '${state.data?.overtimeAmount ?? ''}',
                      ),
                      EarningRow(title: AppLocalizations.of(context).bonus, subTitle: '${state.data?.bonus ?? ''}'),
                      EarningRow(
                        title: AppLocalizations.of(context).leaveDeduction,
                        subTitle: '${state.data?.leaveDeductions ?? ''}',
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
