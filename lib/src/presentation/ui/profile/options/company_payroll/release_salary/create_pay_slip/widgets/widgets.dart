import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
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
    return AutofillGroup(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: Spacing.medium,
        children: [
           Text(AppLocalizations.of(context).updateReleaseSalary),
          const Gap(Spacing.xSmall),
          InputFieldDecoration(
            labelText: AppLocalizations.of(context).overtimeMinutes,
            child: BlocSelector<CreatePaySlipCubit, CreatePaySlipState, ExtraInput>(
              selector: (state) => state.overTimeMinutes,
              builder: (context, overTimeMinutes) {
                return CommonTextField(
                  controller: _overTimeMinutes,
                  hintText: AppLocalizations.of(context).pleaseEnterOvertimeMinutes,
                  onChanged: context.read<CreatePaySlipCubit>().overTimeOnChange,
                  errorText: overTimeMinutes.getErrorMessage(context),
                  keyboardType: TextInputType.number,
                );
              },
            ),
          ),
          InputFieldDecoration(
            labelText: AppLocalizations.of(context).bonus,
            child: BlocSelector<CreatePaySlipCubit, CreatePaySlipState, ExtraInput>(
              selector: (state) => state.bonus,
              builder: (context, bonus) {
                return CommonTextField(
                  controller: _bonus,
                  keyboardType: TextInputType.number,
                  hintText: AppLocalizations.of(context).pleaseEnterBonus,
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
                labelText: AppLocalizations.of(context).accountNumber,
                child: CommonTextField(
                  controller: _accountNumber,
                  hintText: AppLocalizations.of(context).pleaseEnterAccountNumber,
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
                labelText: AppLocalizations.of(context).accountHolderName,
                child: CommonTextField(
                  controller: _accountHolderName,
                  hintText: AppLocalizations.of(context).pleaseEnterAccountHolderName,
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
                labelText: AppLocalizations.of(context).bankName,
                child: CommonTextField(
                  controller: _bankName,
                  hintText: AppLocalizations.of(context).pleaseEnterBankName,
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
                labelText: AppLocalizations.of(context).swiftCode,
                child: CommonTextField(
                  textInputAction: TextInputAction.done,
                  controller: _swiftCode,
                  hintText: AppLocalizations.of(context).pleaseEnterSwiftCode,
                  onChanged: context.read<CreatePaySlipCubit>().swiftCodeOnChange,
                  errorText: swiftCode.getErrorMessage(context),
                ),
              );
            },
          ),
          const Gap(Spacing.xSmall),
           Text(AppLocalizations.of(context).summary),
          const IgnorePointer(ignoring: true, child: SummaryView()),
           Text(AppLocalizations.of(context).earning),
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
    return BlocBuilder<CreatePaySlipCubit, CreatePaySlipState>(
      builder: (context, state) {
        return Column(
          spacing: Spacing.medium,
          children: [
            Row(
              children: [
                Expanded(
                  child: InputFieldDecoration(
                    labelText: AppLocalizations.of(context).totalGrossTime,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.payrollSetting?.grossWage ?? ''}',
                      ),
                      hintText: AppLocalizations.of(context).pleaseEnterTotalGrossTime,
                    ),
                  ),
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: InputFieldDecoration(
                    labelText: AppLocalizations.of(context).totalEffectiveHours,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.summary?.totalEffectiveMinutes ?? ''}',
                      ),
                      hintText: AppLocalizations.of(context).pleaseEnterTotalEffectiveHours,
                    ),
                  ),
                ),
              ],
            ),

            Row(
              children: [
                Expanded(
                  child: InputFieldDecoration(
                    labelText: AppLocalizations.of(context).overtimeHours,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.summary?.overtimeMinutes ?? ''}',
                      ),
                      hintText: 'Please enter overTime hours',
                    ),
                  ),
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: InputFieldDecoration(
                    labelText: AppLocalizations.of(context).totalWorkingDays,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.summary?.totalWorkingDays ?? ''}',
                      ),
                      hintText: AppLocalizations.of(context).pleaseEnterTotalWorkingDays,
                    ),
                  ),
                ),
              ],
            ),

            Row(
              children: [
                Expanded(
                  child: InputFieldDecoration(
                    labelText: AppLocalizations.of(context).totalPresentDays,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.summary?.totalPresentDays ?? ''}',
                      ),
                      hintText: AppLocalizations.of(context).pleaseEnterTotalPresentDays,
                    ),
                  ),
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: InputFieldDecoration(
                    labelText: AppLocalizations.of(context).totalLeave,
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.summary?.totalLeaves ?? ''}',
                      ),
                      hintText: AppLocalizations.of(context).pleaseEnterTotalLeave,
                    ),
                  ),
                ),
              ],
            ),
            InputFieldDecoration(
              labelText: AppLocalizations.of(context).totalHolidays,
              child: CommonTextField(
                controller: TextEditingController(
                  text: '${state.monthlyPayrollSummaryData?.summary?.totalHolidays ?? ''}',
                ),
                hintText: AppLocalizations.of(context).pleaseEnterTotalHolidays,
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
    return BlocBuilder<CreatePaySlipCubit, CreatePaySlipState>(
      builder: (context, state) {
        return Column(
          spacing: Spacing.medium,
          children: [
            Row(
              children: [
                Expanded(
                  child: InputFieldDecoration(
                    labelText: AppLocalizations.of(context).presentDaysWage,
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
                    labelText: AppLocalizations.of(context).overtimeWage,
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
                    labelText: AppLocalizations.of(context).hourlyWage,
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
                    labelText: AppLocalizations.of(context).overtimeAmount,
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
                    labelText: AppLocalizations.of(context).unpaidLeaveCut,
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
                    labelText: AppLocalizations.of(context).bonus,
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
                    labelText: AppLocalizations.of(context).basicWage,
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
                    labelText: AppLocalizations.of(context).grossWage,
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
                    labelText: AppLocalizations.of(context).netWage,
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
                    labelText: AppLocalizations.of(context).netSalary,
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
