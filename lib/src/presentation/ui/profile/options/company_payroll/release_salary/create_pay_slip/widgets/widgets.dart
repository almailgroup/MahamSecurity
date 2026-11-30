import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_input_field.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/create_pay_slip/logic/create_pay_slip_cubit.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

import '../logic/create_pay_slip_state.dart';

class CreatePaySlipArgs {
  final String? guardId;
  final int? month;
  final int? year;

  const CreatePaySlipArgs({this.guardId, this.month, this.year});

  Map<String, dynamic> toMap() {
    return {'guardId': guardId, 'month': month, 'year': year};
  }

  factory CreatePaySlipArgs.fromMap(Map<String, dynamic> map) {
    return CreatePaySlipArgs(guardId: map['guardId'] as String, month: map['month'] as int, year: map['year'] as int);
  }
}

class CreatePaySlipForm extends StatefulWidget {
  const CreatePaySlipForm({super.key});

  @override
  State<CreatePaySlipForm> createState() => _CreatePaySlipFormState();
}

class _CreatePaySlipFormState extends State<CreatePaySlipForm> {
  late final TextEditingController _overTimeMinutes;
  late final TextEditingController _bonus;
  late final TextEditingController _accountNumber;
  late final TextEditingController _accountHolderName;
  late final TextEditingController _bankName;
  late final TextEditingController _swiftCode;

  @override
  void initState() {
    final state = context.read<CreatePaySlipCubit>().state;
    _overTimeMinutes = TextEditingController(text: state.overTimeMinutes.value);
    _bonus = TextEditingController(text: state.bonus.value);
    _accountNumber = TextEditingController(text: state.accountNumber.value);
    _accountHolderName = TextEditingController(text: state.accountHolderName.value);
    _bankName = TextEditingController(text: state.bankName.value);
    _swiftCode = TextEditingController(text: state.swiftCode.value);
    super.initState();
  }

  @override
  void dispose() {
    _overTimeMinutes.dispose();
    _bonus.dispose();
    _accountNumber.dispose();
    _accountHolderName.dispose();
    _bankName.dispose();
    _swiftCode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return AutofillGroup(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: Spacing.medium,
        children: [
          Text(l10n.updateReleaseSalary),
          const Gap(Spacing.xSmall),
          InputFieldDecoration(
            labelText: l10n.overtimeMinutes,
            child: BlocSelector<CreatePaySlipCubit, CreatePaySlipState, ExtraInput>(
              selector: (state) => state.overTimeMinutes,
              builder: (context, overTimeMinutes) {
                return CommonTextField(
                  controller: _overTimeMinutes,
                  hintText: l10n.pleaseEnterOvertimeMinutes,
                  onChanged: context.read<CreatePaySlipCubit>().overTimeOnChange,
                  errorText: overTimeMinutes.getErrorMessage(context),
                  keyboardType: TextInputType.number,
                );
              },
            ),
          ),
          InputFieldDecoration(
            labelText: l10n.bonus,
            child: BlocSelector<CreatePaySlipCubit, CreatePaySlipState, ExtraInput>(
              selector: (state) => state.bonus,
              builder: (context, bonus) {
                return CommonTextField(
                  controller: _bonus,
                  keyboardType: TextInputType.number,
                  hintText: l10n.pleaseEnterBonus,
                  onChanged: context.read<CreatePaySlipCubit>().bonusOnChange,
                  errorText: bonus.getErrorMessage(context),
                );
              },
            ),
          ),
          BlocSelector<CreatePaySlipCubit, CreatePaySlipState, ExtraInput>(
            selector: (state) => state.accountNumber,
            builder: (context, accountNumber) {
              return InputFieldDecoration(
                labelText: l10n.accountNumber,
                child: CommonTextField(
                  controller: _accountNumber,
                  hintText: l10n.pleaseEnterAccountNumber,
                  onChanged: context.read<CreatePaySlipCubit>().accountNumberOnChange,
                  errorText: accountNumber.getErrorMessage(context),
                ),
              );
            },
          ),
          BlocSelector<CreatePaySlipCubit, CreatePaySlipState, ExtraInput>(
            selector: (state) => state.accountHolderName,
            builder: (context, accountHolderName) {
              return InputFieldDecoration(
                labelText: l10n.accountHolderName,
                child: CommonTextField(
                  controller: _accountHolderName,
                  hintText: l10n.pleaseEnterAccountHolderName,
                  onChanged: context.read<CreatePaySlipCubit>().accountHolderOnChange,
                  errorText: accountHolderName.getErrorMessage(context),
                ),
              );
            },
          ),
          BlocSelector<CreatePaySlipCubit, CreatePaySlipState, ExtraInput>(
            selector: (state) => state.bankName,
            builder: (context, bankName) {
              return InputFieldDecoration(
                labelText: l10n.bankName,
                child: CommonTextField(
                  controller: _bankName,
                  hintText: l10n.pleaseEnterBankName,
                  onChanged: context.read<CreatePaySlipCubit>().bankOnChange,
                  errorText: bankName.getErrorMessage(context),
                ),
              );
            },
          ),
          BlocSelector<CreatePaySlipCubit, CreatePaySlipState, ExtraInput>(
            selector: (state) => state.swiftCode,
            builder: (context, swiftCode) {
              return InputFieldDecoration(
                labelText: l10n.swiftCode,
                child: CommonTextField(
                  textInputAction: TextInputAction.done,
                  controller: _swiftCode,
                  hintText: l10n.pleaseEnterSwiftCode,
                  onChanged: context.read<CreatePaySlipCubit>().swiftCodeOnChange,
                  errorText: swiftCode.getErrorMessage(context),
                ),
              );
            },
          ),
          const Gap(Spacing.xSmall),
          Text(l10n.summary),
          const IgnorePointer(ignoring: true, child: SummaryView()),
          Text(l10n.earning),
          const IgnorePointer(ignoring: true, child: EarningView()),
        ],
      ),
    );
  }
}

class SummaryView extends StatelessWidget {
  const SummaryView({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return BlocBuilder<CreatePaySlipCubit, CreatePaySlipState>(
      builder: (context, state) {
        return Column(
          spacing: Spacing.medium,
          children: [
            Row(
              children: [
                Expanded(
                  child: InputFieldDecoration(
                    labelText: l10n.totalGrossTime,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.payrollSetting?.grossWage ?? ''}',
                      ),
                      hintText: l10n.pleaseEnterTotalGrossTime,
                    ),
                  ),
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: InputFieldDecoration(
                    labelText: l10n.totalEffectiveHours,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.summary?.totalEffectiveMinutes ?? ''}',
                      ),
                      hintText: l10n.pleaseEnterTotalEffectiveHours,
                    ),
                  ),
                ),
              ],
            ),

            Row(
              children: [
                Expanded(
                  child: InputFieldDecoration(
                    labelText: l10n.overtimeHours,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.summary?.overtimeMinutes ?? ''}',
                      ),
                      hintText: l10n.pleaseEnterOverTimeHours,
                    ),
                  ),
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: InputFieldDecoration(
                    labelText: l10n.totalWorkingDays,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.summary?.totalWorkingDays ?? ''}',
                      ),
                      hintText: l10n.pleaseEnterTotalWorkingDays,
                    ),
                  ),
                ),
              ],
            ),

            Row(
              children: [
                Expanded(
                  child: InputFieldDecoration(
                    labelText: l10n.totalPresentDays,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.summary?.totalPresentDays ?? ''}',
                      ),
                      hintText: l10n.pleaseEnterTotalPresentDays,
                    ),
                  ),
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: InputFieldDecoration(
                    labelText: l10n.totalLeave,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.summary?.totalLeaves ?? ''}',
                      ),
                      hintText: l10n.pleaseEnterTotalLeave,
                    ),
                  ),
                ),
              ],
            ),
            InputFieldDecoration(
              labelText: l10n.totalHolidays,
              child: CommonTextField(
                controller: TextEditingController(
                  text: '${state.monthlyPayrollSummaryData?.summary?.totalHolidays ?? ''}',
                ),
                hintText: l10n.pleaseEnterTotalHolidays,
              ),
            ),
          ],
        );
      },
    );
  }
}

class EarningView extends StatelessWidget {
  const EarningView({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return BlocBuilder<CreatePaySlipCubit, CreatePaySlipState>(
      builder: (context, state) {
        return Column(
          spacing: Spacing.medium,
          children: [
            Row(
              children: [
                Expanded(
                  child: InputFieldDecoration(
                    labelText: l10n.presentDaysWage,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.payrollSummary?.presentDaysWage ?? ''}',
                      ),
                      hintText: '-',
                    ),
                  ),
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: InputFieldDecoration(
                    labelText: l10n.overtimeWage,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.payrollSetting?.overTimeWage ?? ''}',
                      ),
                      hintText: '-',
                    ),
                  ),
                ),
              ],
            ),
            Row(
              children: [
                Expanded(
                  child: InputFieldDecoration(
                    labelText: l10n.hourlyWage,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.payrollSetting?.hourlyWage ?? ''}',
                      ),
                      hintText: '-',
                    ),
                  ),
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: InputFieldDecoration(
                    labelText: l10n.overtimeAmount,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.payrollSummary?.overTimeAmount ?? ''}',
                      ),
                      hintText: '-',
                    ),
                  ),
                ),
              ],
            ),

            Row(
              children: [
                Expanded(
                  child: InputFieldDecoration(
                    labelText: l10n.unpaidLeaveCut,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.payrollSummary?.unpaidLeaveCut ?? ''}',
                      ),
                      hintText: '-',
                    ),
                  ),
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: InputFieldDecoration(
                    labelText: l10n.bonus,
                    child: CommonTextField(
                      controller: TextEditingController(text: '${state.monthlyPayrollSummaryData?.bonus ?? ''}'),
                      hintText: '-',
                    ),
                  ),
                ),
              ],
            ),

            Row(
              children: [
                Expanded(
                  child: InputFieldDecoration(
                    labelText: l10n.basicWage,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.payrollSetting?.basicWage ?? ''}',
                      ),
                      hintText: '-',
                    ),
                  ),
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: InputFieldDecoration(
                    labelText: l10n.grossWage,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.payrollSetting?.grossWage ?? ''}',
                      ),
                      hintText: '-',
                    ),
                  ),
                ),
              ],
            ),

            Row(
              children: [
                Expanded(
                  child: InputFieldDecoration(
                    labelText: l10n.netWage,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.payrollSetting?.netWage ?? ''}',
                      ),
                      hintText: '-',
                    ),
                  ),
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: InputFieldDecoration(
                    labelText: l10n.netSalary,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.payrollSummary?.netSalary ?? ''}',
                      ),
                      hintText: '-',
                    ),
                  ),
                ),
              ],
            ),
          ],
        );
      },
    );
  }
}
