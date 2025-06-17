import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/payroll_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/add_payroll/logic/add_payroll_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/add_payroll/logic/add_payroll_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

class AddPayrollForm extends StatefulWidget {
  final PayrollResponseData args;

  const AddPayrollForm({super.key, required this.args});

  @override
  State<AddPayrollForm> createState() => _AddPayrollFormState();
}

class _AddPayrollFormState extends State<AddPayrollForm> {
  late final TextEditingController _guardController;
  late final TextEditingController _basicWageController;
  late final TextEditingController _grossWageController;
  late final TextEditingController _netWageController;
  late final TextEditingController _hourlyWageController;
  late final TextEditingController _overTimeWageController;
  late final TextEditingController _bankAccountNumberController;
  late final TextEditingController _bankAccountHolderNameController;
  late final TextEditingController _bankNameController;
  late final TextEditingController _swiftCodeController;

  late final FocusNode _basicWageFocusNode;
  late final FocusNode _grossWageFocusNode;
  late final FocusNode _netWageFocusNode;
  late final FocusNode _hourlyWageFocusNode;
  late final FocusNode _overTimeWageFocusNode;
  late final FocusNode _bankAccountNumberFocusNode;
  late final FocusNode _bankAccountHolderNameFocusNode;
  late final FocusNode _bankNameFocusNode;
  late final FocusNode _swiftCodeFocusNode;

  @override
  void dispose() {
    _guardController.dispose();
    _basicWageController.dispose();
    _grossWageController.dispose();
    _netWageController.dispose();
    _hourlyWageController.dispose();
    _overTimeWageController.dispose();
    _bankAccountNumberController.dispose();
    _bankAccountHolderNameController.dispose();
    _bankNameController.dispose();
    _swiftCodeController.dispose();
    _basicWageFocusNode.dispose();
    _grossWageFocusNode.dispose();
    _netWageFocusNode.dispose();
    _hourlyWageFocusNode.dispose();
    _overTimeWageFocusNode.dispose();
    _bankAccountNumberFocusNode.dispose();
    _bankAccountHolderNameFocusNode.dispose();
    _bankNameFocusNode.dispose();
    _swiftCodeFocusNode.dispose();

    super.dispose();
  }

  @override
  void initState() {
    final cubit = context.read<AddPayrollCubit>();
    final state = cubit.state;
    final args = widget.args;
    final isEdit = args.moduleType == FormActionType.edit.value;

    if (isEdit) {
      _setEditData(cubit, args);
    }
    _guardController = TextEditingController(text: isEdit ? args.guardDetails?.name ?? '' : state.guard.value);
    _basicWageController = TextEditingController(
      text: isEdit ? args.basicWage?.toString() ?? '' : state.basicWage.value,
    );
    _grossWageController = TextEditingController(
      text: isEdit ? args.grossWage?.toString() ?? '' : state.grossWage.value,
    );
    _netWageController = TextEditingController(text: isEdit ? args.netWage?.toString() ?? '' : state.netWage.value);
    _hourlyWageController = TextEditingController(
      text: isEdit ? args.hourlyWage?.toString() ?? '' : state.hourlyWage.value,
    );
    _overTimeWageController = TextEditingController(
      text: isEdit ? args.overTimeWage?.toString() ?? '' : state.overTimeWage.value,
    );
    _bankAccountNumberController = TextEditingController(
      text: isEdit ? args.bankDetails?.accountNumber ?? '' : state.bankAccountNumber.value,
    );
    _bankAccountHolderNameController = TextEditingController(
      text: isEdit ? args.bankDetails?.accountHolderName ?? '' : state.bankAccountHolderName.value,
    );
    _bankNameController = TextEditingController(text: isEdit ? args.bankDetails?.bankName ?? '' : state.bankName.value);
    _swiftCodeController = TextEditingController(
      text: isEdit ? args.bankDetails?.swiftCode ?? '' : state.swiftCode.value,
    );

    _basicWageFocusNode = FocusNode();
    _grossWageFocusNode = FocusNode();
    _netWageFocusNode = FocusNode();
    _hourlyWageFocusNode = FocusNode();
    _overTimeWageFocusNode = FocusNode();
    _bankAccountNumberFocusNode = FocusNode();
    _bankAccountHolderNameFocusNode = FocusNode();
    _bankNameFocusNode = FocusNode();
    _swiftCodeFocusNode = FocusNode();

    super.initState();
  }

  void _setEditData(AddPayrollCubit cubit, PayrollResponseData args) {
    cubit.setData(
      guard: args.guardDetails?.name ?? '',
      basicWage: args.basicWage?.toString() ?? '',
      grossWage: args.grossWage?.toString() ?? '',
      netWage: args.netWage?.toString() ?? '',
      hourlyWage: args.hourlyWage?.toString() ?? '',
      overTimeWage: args.overTimeWage?.toString() ?? '',
      bankAccountNumber: args.bankDetails?.accountNumber ?? '',
      bankAccountHolderName: args.bankDetails?.accountHolderName ?? '',
      bankName: args.bankDetails?.bankName ?? '',
      swiftCode: args.bankDetails?.swiftCode ?? '',
    );
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return AutofillGroup(
      child: Column(
        spacing: Spacing.small,
        children: [
          ///guard
          /* InputFieldDecoration(
            labelText: localizations.guard,
            child:
                BlocSelector<AddPayrollCubit, AddPayrollState, ({ExtraInput guard, List<GuardResponseData> guardList})>(
                  selector: (state) => (guard: state.guard, guardList: state.guardList),
                  builder: (context, value) {
                    final guard = value.guard;
                    final guardList =
                        value.guardList
                            .where((e) => e.isActive == ActiveStatus.active.value)
                            .map((e) => e.name ?? '')
                            .toList();
                    return CustomDropDown(
                      key: ValueKey(guardList),
                      items: guardList,
                      noDataText: localizations.noGuardAvailable,
                      value: guard.value,
                      onChanged: (value) {
                        _basicWageFocusNode.requestFocus();
                        context.read<AddPayrollCubit>().onGuardChanged(value ?? '');
                      },
                      hintText: localizations.selectGuard,
                    );
                  },
                ),
          ),*/
          BlocSelector<AddPayrollCubit, AddPayrollState, ({ExtraInput guard, List<GuardResponseData> guardList})>(
            selector: (state) => (guard: state.guard, guardList: state.guardList),
            builder: (context, value) {
              final guardValue = value.guard;
              final guardList = value.guardList;
              final items = guardList.map((e) => e.name ?? '').toList();
              return InputFieldDecoration(
                labelText: localizations.guard,
                child: CommonTextField(
                  controller: _guardController,
                  readOnly: true,
                  hintText: localizations.selectGuard,
                  onTap: () async {
                    context
                        .push(
                          '${context.currentPath}/common-list',
                          extra: CommonListArgs(data: items, title: 'Guard List', selectedItem: guardValue.value),
                        )
                        .then((value) async {
                          if (value != null) {
                            if (context.mounted) {
                              _basicWageFocusNode.requestFocus();
                              context.read<AddPayrollCubit>().onGuardChanged(value.toString());
                              _guardController.text = value.toString();
                            }
                          }
                        });
                  },

                  textInputAction: TextInputAction.next,
                  onChanged: (value) => context.read<AddPayrollCubit>().onGuardChanged(value),
                ),
              );
            },
          ),

          /// Basic Wage
          BlocSelector<AddPayrollCubit, AddPayrollState, ExtraInput>(
            selector: (state) => state.basicWage,
            builder:
                (context, basicWage) => InputFieldDecoration(
                  labelText: localizations.basicWageTitle,
                  child: CommonTextField(
                    controller: _basicWageController,
                    focusNode: _basicWageFocusNode,
                    hintText: localizations.pleaseEnterBasicWage,
                    textInputAction: TextInputAction.next,
                    keyboardType: TextInputType.number,
                    errorText: basicWage.getErrorMessage(context),
                    onChanged: (value) => context.read<AddPayrollCubit>().onBasicWageChanged(value),
                    onEditingComplete: () => _grossWageFocusNode.requestFocus(),
                  ),
                ),
          ),

          /// Gross Wage
          BlocSelector<AddPayrollCubit, AddPayrollState, ExtraInput>(
            selector: (state) => state.grossWage,
            builder:
                (context, grossWage) => InputFieldDecoration(
                  labelText: localizations.grossWageTitle,
                  child: CommonTextField(
                    controller: _grossWageController,
                    focusNode: _grossWageFocusNode,
                    hintText: localizations.pleaseEnterGrossWage,
                    textInputAction: TextInputAction.next,
                    keyboardType: TextInputType.number,
                    errorText: grossWage.getErrorMessage(context),
                    onChanged: (value) => context.read<AddPayrollCubit>().onGrossWageChanged(value),

                    onEditingComplete: () => _netWageFocusNode.requestFocus(),
                  ),
                ),
          ),

          /// Net Wage
          BlocSelector<AddPayrollCubit, AddPayrollState, ExtraInput>(
            selector: (state) => state.netWage,
            builder:
                (context, netWage) => InputFieldDecoration(
                  labelText: localizations.netWageTitle,
                  child: CommonTextField(
                    controller: _netWageController,
                    focusNode: _netWageFocusNode,
                    hintText: localizations.pleaseEnterNetWage,
                    textInputAction: TextInputAction.next,
                    keyboardType: TextInputType.number,
                    errorText: netWage.getErrorMessage(context),
                    onChanged: (value) => context.read<AddPayrollCubit>().onNetWageChanged(value),

                    onEditingComplete: () => _hourlyWageFocusNode.requestFocus(),
                  ),
                ),
          ),

          /// Hourly Wage
          BlocSelector<AddPayrollCubit, AddPayrollState, ExtraInput>(
            selector: (state) => state.hourlyWage,
            builder:
                (context, hourlyWage) => InputFieldDecoration(
                  labelText: localizations.hourlyWage,
                  child: CommonTextField(
                    controller: _hourlyWageController,
                    focusNode: _hourlyWageFocusNode,
                    hintText: localizations.pleaseEnterHourlyWage,
                    textInputAction: TextInputAction.next,
                    keyboardType: TextInputType.number,
                    errorText: hourlyWage.getErrorMessage(context),
                    onChanged: (value) => context.read<AddPayrollCubit>().onHourlyWageChanged(value),

                    onEditingComplete: () => _overTimeWageFocusNode.requestFocus(),
                  ),
                ),
          ),

          /// Overtime Wage
          BlocSelector<AddPayrollCubit, AddPayrollState, ExtraInput>(
            selector: (state) => state.overTimeWage,
            builder:
                (context, overTimeWage) => InputFieldDecoration(
                  labelText: localizations.overTimeWageTitle,
                  child: CommonTextField(
                    controller: _overTimeWageController,
                    focusNode: _overTimeWageFocusNode,
                    hintText: localizations.pleaseEnterOvertimeWage,
                    textInputAction: TextInputAction.next,
                    keyboardType: TextInputType.number,
                    errorText: overTimeWage.getErrorMessage(context),
                    onChanged: (value) => context.read<AddPayrollCubit>().onOverTimeWageChanged(value),
                    onEditingComplete: () => _bankAccountNumberFocusNode.requestFocus(),
                  ),
                ),
          ),

          /// Bank Account Number
          BlocSelector<AddPayrollCubit, AddPayrollState, ExtraInput>(
            selector: (state) => state.bankAccountNumber,
            builder:
                (context, bankAccountNumber) => InputFieldDecoration(
                  labelText: localizations.bankAccountNumber,
                  child: CommonTextField(
                    controller: _bankAccountNumberController,
                    focusNode: _bankAccountNumberFocusNode,
                    hintText: localizations.pleaseEnterBankAccountNumber,
                    textInputAction: TextInputAction.next,
                    keyboardType: TextInputType.text,
                    // inputFormatters: [LengthLimitingTextInputFormatter(16)],
                    errorText: bankAccountNumber.getErrorMessage(context),
                    onChanged: (value) => context.read<AddPayrollCubit>().onBankAccountNumberChanged(value),
                    onEditingComplete: () => _bankAccountHolderNameFocusNode.requestFocus(),
                  ),
                ),
          ),

          /// Bank Account Holder Name
          BlocSelector<AddPayrollCubit, AddPayrollState, ExtraInput>(
            selector: (state) => state.bankAccountHolderName,
            builder:
                (context, bankAccountHolderName) => InputFieldDecoration(
                  labelText: localizations.bankAccountHolderName,
                  child: CommonTextField(
                    controller: _bankAccountHolderNameController,
                    focusNode: _bankAccountHolderNameFocusNode,
                    hintText: localizations.pleaseEnterAccountHolderName,
                    textInputAction: TextInputAction.next,
                    keyboardType: TextInputType.text,
                    errorText: bankAccountHolderName.getErrorMessage(context),
                    onChanged: (value) => context.read<AddPayrollCubit>().onBankAccountHolderNameChanged(value),

                    onEditingComplete: () => _bankNameFocusNode.requestFocus(),
                  ),
                ),
          ),

          /// Bank Name
          BlocSelector<AddPayrollCubit, AddPayrollState, ExtraInput>(
            selector: (state) => state.bankName,
            builder:
                (context, bankName) => InputFieldDecoration(
                  labelText: localizations.bankNameTitle,
                  child: CommonTextField(
                    controller: _bankNameController,
                    focusNode: _bankNameFocusNode,
                    hintText: localizations.pleaseEnterBankName,
                    textInputAction: TextInputAction.next,
                    keyboardType: TextInputType.text,
                    errorText: bankName.getErrorMessage(context),
                    onChanged: (value) => context.read<AddPayrollCubit>().onBankNameChanged(value),
                    onEditingComplete: () => _swiftCodeFocusNode.requestFocus(),
                  ),
                ),
          ),

          /// Swift Code
          BlocSelector<AddPayrollCubit, AddPayrollState, ExtraInput>(
            selector: (state) => state.swiftCode,
            builder:
                (context, swiftCode) => InputFieldDecoration(
                  labelText: localizations.swiftCode,
                  child: CommonTextField(
                    controller: _swiftCodeController,
                    focusNode: _swiftCodeFocusNode,
                    hintText: localizations.pleaseEnterSwiftCode,
                    textInputAction: TextInputAction.done,
                    // inputFormatters: [LengthLimitingTextInputFormatter(16)],
                    onChanged: (value) => context.read<AddPayrollCubit>().onSwiftCodeChanged(value),
                    errorText: swiftCode.getErrorMessage(context),
                    keyboardType: TextInputType.text,
                  ),
                ),
          ),
        ],
      ),
    );
  }
}
