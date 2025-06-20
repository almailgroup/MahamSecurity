import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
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
          const Text('Update & Release Salary'),
          const Gap(Spacing.xSmall),
          InputFieldDecoration(
            labelText: 'OverTime Minutes',
            child: BlocSelector<CreatePaySlipCubit, CreatePaySlipState, ExtraInput>(
              selector: (state) => state.overTimeMinutes,
              builder: (context, overTimeMinutes) {
                return CommonTextField(
                  controller: _overTimeMinutes,
                  hintText: 'Please enter overTime minutes',
                  onChanged: context.read<CreatePaySlipCubit>().overTimeOnChange,
                  errorText: overTimeMinutes.getErrorMessage(context),
                  keyboardType: TextInputType.number,
                );
              },
            ),
          ),
          InputFieldDecoration(
            labelText: 'Bonus',
            child: BlocSelector<CreatePaySlipCubit, CreatePaySlipState, ExtraInput>(
              selector: (state) => state.bonus,
              builder: (context, bonus) {
                return CommonTextField(
                  controller: _bonus,
                  keyboardType: TextInputType.number,
                  hintText: 'Please enter bonus',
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
                labelText: 'Account Number',
                child: CommonTextField(
                  controller: _accountNumber,
                  hintText: 'Please enter account number',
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
                labelText: 'Account Holder Name',
                child: CommonTextField(
                  controller: _accountHolderName,
                  hintText: 'Please enter account holder name',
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
                labelText: 'Bank Name',
                child: CommonTextField(
                  controller: _bankName,
                  hintText: 'Please enter bank name',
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
                labelText: 'Swift Code',
                child: CommonTextField(
                  textInputAction: TextInputAction.done,
                  controller: _swiftCode,
                  hintText: 'Please enter swift code',
                  onChanged: context.read<CreatePaySlipCubit>().swiftCodeOnChange,
                  errorText: swiftCode.getErrorMessage(context),
                ),
              );
            },
          ),
          const Gap(Spacing.xSmall),
          const Text('Summary'),
          const IgnorePointer(ignoring: true, child: SummaryView()),
          const Text('Earning'),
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
                    labelText: 'Total Gross Time',
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.payrollSetting?.grossWage ?? ''}',
                      ),
                      hintText: 'Please enter total gross time',
                    ),
                  ),
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: InputFieldDecoration(
                    labelText: 'Total Effective Hours',
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.summary?.totalEffectiveMinutes ?? ''}',
                      ),
                      hintText: 'Please enter total effective hours',
                    ),
                  ),
                ),
              ],
            ),

            Row(
              children: [
                Expanded(
                  child: InputFieldDecoration(
                    labelText: 'OverTime Hours',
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
                    labelText: 'Total Working Days',
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.summary?.totalWorkingDays ?? ''}',
                      ),
                      hintText: 'Please enter total working days',
                    ),
                  ),
                ),
              ],
            ),

            Row(
              children: [
                Expanded(
                  child: InputFieldDecoration(
                    labelText: 'Total Present Days',
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.summary?.totalPresentDays ?? ''}',
                      ),
                      hintText: 'Please enter total present days',
                    ),
                  ),
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: InputFieldDecoration(
                    labelText: 'Total Leave',
                    child: CommonTextField(
                      controller: TextEditingController(
                        text: '${state.monthlyPayrollSummaryData?.summary?.totalLeaves ?? ''}',
                      ),
                      hintText: 'Please enter total leave',
                    ),
                  ),
                ),
              ],
            ),
            InputFieldDecoration(
              labelText: 'Total Holidays',
              child: CommonTextField(
                controller: TextEditingController(
                  text: '${state.monthlyPayrollSummaryData?.summary?.totalHolidays ?? ''}',
                ),
                hintText: 'Please enter total holidays',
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
                    labelText: 'Present Days Wage',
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
                    labelText: 'OverTime Wage',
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
                    labelText: 'Hourly Wage',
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
                    labelText: 'OverTime Amount',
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
                    labelText: 'Unpaid Leave Cut',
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
                    labelText: 'Bonus',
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
                    labelText: 'Basic Wage',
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
                    labelText: 'Gross Wage',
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
                    labelText: 'Net Wage',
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
                    labelText: 'Net Salary',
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
