import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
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
import 'package:security_saas/src/utils/guard_selection.dart';
import 'package:syncfusion_flutter_datepicker/datepicker.dart';

class AddPayrollForm extends StatefulWidget {
  final PayrollResponseData args;

  const AddPayrollForm({super.key, required this.args});

  @override
  State<AddPayrollForm> createState() => _AddPayrollFormState();
}

class _AddPayrollFormState extends State<AddPayrollForm> {
  late final TextEditingController _guardController;
  late final TextEditingController _effectiveDateController;
  late final TextEditingController _basicWageController;
  late final TextEditingController _grossWageController;
  late final TextEditingController _netWageController;
  late final TextEditingController _bankAccountNumberController;
  late final TextEditingController _bankAccountHolderNameController;
  late final TextEditingController _bankNameController;
  late final TextEditingController _swiftCodeController;

  late final FocusNode _effectiveDateFocusNode;
  late final FocusNode _basicWageFocusNode;
  late final FocusNode _grossWageFocusNode;
  late final FocusNode _netWageFocusNode;
  late final FocusNode _bankAccountNumberFocusNode;
  late final FocusNode _bankAccountHolderNameFocusNode;
  late final FocusNode _bankNameFocusNode;
  late final FocusNode _swiftCodeFocusNode;

  @override
  void dispose() {
    _guardController.dispose();
    _effectiveDateController.dispose();
    _basicWageController.dispose();
    _grossWageController.dispose();
    _netWageController.dispose();
    _bankAccountNumberController.dispose();
    _bankAccountHolderNameController.dispose();
    _bankNameController.dispose();
    _swiftCodeController.dispose();
    _effectiveDateFocusNode.dispose();
    _basicWageFocusNode.dispose();
    _grossWageFocusNode.dispose();
    _netWageFocusNode.dispose();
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

    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    var effectiveDateValue = state.effectiveDate.value;
    if (effectiveDateValue.isEmpty) {
      effectiveDateValue = _currentEffectiveMonthValue(timezone);
      cubit.onEffectiveDateChanged(effectiveDateValue);
    }

    _guardController = TextEditingController(text: isEdit ? args.guardDetails?.name ?? '' : state.guard.value);
    _effectiveDateController = TextEditingController(
      text: isEdit
          ? _formatEffectiveDateForDisplay(args.effectedDate ?? '')
          : _formatEffectiveDateForDisplay(effectiveDateValue),
    );
    _basicWageController = TextEditingController(
      text: isEdit ? args.basicWage?.toAmountString() ?? '' : state.basicWage.value,
    );
    _grossWageController = TextEditingController(
      text: isEdit ? args.grossWage?.toAmountString() ?? '' : state.grossWage.value,
    );
    _netWageController = TextEditingController(text: isEdit ? args.netWage?.toAmountString() ?? '' : state.netWage.value);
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

    _effectiveDateFocusNode = FocusNode();
    _basicWageFocusNode = FocusNode();
    _grossWageFocusNode = FocusNode();
    _netWageFocusNode = FocusNode();
    _bankAccountNumberFocusNode = FocusNode();
    _bankAccountHolderNameFocusNode = FocusNode();
    _bankNameFocusNode = FocusNode();
    _swiftCodeFocusNode = FocusNode();

    super.initState();
  }

  void _setEditData(AddPayrollCubit cubit, PayrollResponseData args) {
    cubit.setData(
      guard: args.guardDetails?.name ?? '',
      basicWage: args.basicWage?.toAmountString() ?? '',
      grossWage: args.grossWage?.toAmountString() ?? '',
      netWage: args.netWage?.toAmountString() ?? '',
      effectiveDate: args.effectedDate ?? '',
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
        spacing: Spacing.medium,
        children: [
          ///guard
          BlocSelector<
            AddPayrollCubit,
            AddPayrollState,
            ({ExtraInput guard, List<GuardResponseData> guardList, int assigneeUserType})
          >(
            selector: (state) => (guard: state.guard, guardList: state.guardList, assigneeUserType: state.assigneeUserType),
            builder: (context, value) {
              final guardValue = value.guard;
              if (_guardController.text != guardValue.value) {
                _guardController.text = guardValue.value;
              }
              final isSiteSupervisor = value.assigneeUserType == UserType.siteSupervisor.value;
              final items = guardPickerItems(
                value.guardList,
                includeId: context.read<AddPayrollCubit>().state.args?.guard,
                activeOnly: false,
              );
              return InputFieldDecoration(
                labelText: isSiteSupervisor ? localizations.siteSupervisor : localizations.employee,
                child: CommonTextField(
                  controller: _guardController,
                  readOnly: true,
                  hintText: isSiteSupervisor ? localizations.selectSiteSupervisor : localizations.selectEmployee,
                  onTap: () async {
                    if (widget.args.moduleType != FormActionType.edit.value) {
                      context
                          .push(
                            '${context.currentPath}/common-list',
                            extra: CommonListArgs(
                              data: items,
                              title: isSiteSupervisor
                                  ? AppLocalizations.of(context).siteSupervisorList
                                  : AppLocalizations.of(context).employeeList,
                              selectedItem: guardValue.value,
                            ),
                          )
                          .then((value) async {
                            if (value != null) {
                              if (context.mounted) {
                                _effectiveDateFocusNode.requestFocus();
                                context.read<AddPayrollCubit>().onGuardChanged(value.toString());
                                _guardController.text = value.toString();
                              }
                            }
                          });
                    }
                  },

                  textInputAction: TextInputAction.next,
                  onChanged: (value) => context.read<AddPayrollCubit>().onGuardChanged(value),
                ),
              );
            },
          ),

          /// Effective Date
          BlocSelector<AddPayrollCubit, AddPayrollState, ExtraInput>(
            selector: (state) => state.effectiveDate,
            builder: (context, effectiveDate) => InputFieldDecoration(
              labelText: localizations.effectiveDate,
              child: CommonTextField(
                controller: _effectiveDateController,
                focusNode: _effectiveDateFocusNode,
                hintText: localizations.selectEffectiveDate,
                readOnly: true,
                errorText: effectiveDate.getErrorMessage(context),
                suffixIcon: Icon(Icons.calendar_month, color: context.colorScheme.onSurface),
                onTap: () => _pickEffectiveMonth(context),
                onEditingComplete: () => _basicWageFocusNode.requestFocus(),
              ),
            ),
          ),

          /// Basic Wage
          BlocSelector<AddPayrollCubit, AddPayrollState, ExtraInput>(
            selector: (state) => state.basicWage,
            builder: (context, basicWage) => InputFieldDecoration(
              labelText: localizations.basicWageTitle,
              child: CommonTextField(
                controller: _basicWageController,
                focusNode: _basicWageFocusNode,
                hintText: localizations.pleaseEnterBasicWage,
                textInputAction: TextInputAction.next,
                keyboardType: TextInputType.number,
                inputFormatters: [LengthLimitingTextInputFormatter(8)],
                errorText: basicWage.getErrorMessage(context),
                onChanged: (value) => context.read<AddPayrollCubit>().onBasicWageChanged(value),
                onEditingComplete: () => _grossWageFocusNode.requestFocus(),
              ),
            ),
          ),

          /// Gross Wage
          BlocSelector<AddPayrollCubit, AddPayrollState, ExtraInput>(
            selector: (state) => state.grossWage,
            builder: (context, grossWage) => InputFieldDecoration(
              labelText: localizations.grossWageTitle,
              child: CommonTextField(
                controller: _grossWageController,
                focusNode: _grossWageFocusNode,
                hintText: localizations.pleaseEnterGrossWage,
                textInputAction: TextInputAction.next,
                keyboardType: TextInputType.number,
                inputFormatters: [LengthLimitingTextInputFormatter(8)],
                errorText: grossWage.getErrorMessage(context),
                onChanged: (value) => context.read<AddPayrollCubit>().onGrossWageChanged(value),

                onEditingComplete: () => _netWageFocusNode.requestFocus(),
              ),
            ),
          ),

          /// Net Wage
          BlocSelector<AddPayrollCubit, AddPayrollState, ExtraInput>(
            selector: (state) => state.netWage,
            builder: (context, netWage) => InputFieldDecoration(
              labelText: localizations.netWageTitle,
              child: CommonTextField(
                controller: _netWageController,
                focusNode: _netWageFocusNode,
                inputFormatters: [LengthLimitingTextInputFormatter(8)],
                hintText: localizations.pleaseEnterNetWage,
                textInputAction: TextInputAction.next,
                keyboardType: TextInputType.number,
                errorText: netWage.getErrorMessage(context),
                onChanged: (value) => context.read<AddPayrollCubit>().onNetWageChanged(value),

                onEditingComplete: () => _bankAccountNumberFocusNode.requestFocus(),
              ),
            ),
          ),

          /// Bank Account Number
          BlocSelector<AddPayrollCubit, AddPayrollState, ExtraInput>(
            selector: (state) => state.bankAccountNumber,
            builder: (context, bankAccountNumber) => InputFieldDecoration(
              labelText: localizations.bankAccountNumber,
              child: CommonTextField(
                controller: _bankAccountNumberController,
                focusNode: _bankAccountNumberFocusNode,
                hintText: localizations.pleaseEnterBankAccountNumber,
                textInputAction: TextInputAction.next,
                keyboardType: TextInputType.number,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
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
            builder: (context, bankAccountHolderName) => InputFieldDecoration(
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
            builder: (context, bankName) => InputFieldDecoration(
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
            builder: (context, swiftCode) => InputFieldDecoration(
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

  String _currentEffectiveMonthValue(String timezone) {
    final now = getTimezoneCurrentDate(timezone);
    return DateFormat('yyyy-MM').format(DateTime(now.year, now.month));
  }

  String _formatEffectiveDateForDisplay(String value) {
    if (value.isEmpty) return '';
    try {
      final parsed = DateFormat('yyyy-MM').parse(value);
      return DateFormat('MMM yyyy').format(parsed);
    } catch (_) {
      return value;
    }
  }

  Future<void> _pickEffectiveMonth(BuildContext context) async {
    final localizations = context.localizations;
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    final now = getTimezoneCurrentDate(timezone);
    final minDate = DateTime(now.year, now.month, 1);
    final maxDate = DateTime(2100, 12, 31);

    DateTime initialDate = minDate;
    final cubit = context.read<AddPayrollCubit>();
    final storedValue = cubit.state.effectiveDate.value;
    if (storedValue.isNotEmpty) {
      try {
        initialDate = DateFormat('yyyy-MM').parse(storedValue);
        if (initialDate.isBefore(minDate)) {
          initialDate = minDate;
        }
      } catch (_) {
        initialDate = minDate;
      }
    }

    await showDialog<void>(
      context: context,
      builder: (dialogContext) {
        void applyMonthSelection(DateTime pickedDate) {
          final normalizedMonth = DateTime(pickedDate.year, pickedDate.month);
          if (normalizedMonth.isBefore(minDate)) {
            return;
          }

          final storedDate = DateFormat('yyyy-MM').format(normalizedMonth);
          final displayDate = DateFormat('MMM yyyy').format(normalizedMonth);
          _effectiveDateController.text = displayDate;
          cubit.onEffectiveDateChanged(storedDate);
          dialogContext.pop();
          if (context.mounted) {
            _basicWageFocusNode.requestFocus();
          }
        }

        return Dialog(
          insetPadding: const EdgeInsets.all(16),
          clipBehavior: Clip.hardEdge,
          backgroundColor: dialogContext.colorScheme.surface,
          child: ConstrainedBox(
            constraints: LayoutConstraints.modalDialog,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                DialogHeader(title: Text(localizations.selectMonth), hasCloseButton: false),
                Divider(color: dialogContext.colorScheme.onPrimaryContainer.applyOpacity(0.3), height: 1),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.xSmall),
                  child: SizedBox(
                    height: 280,
                    width: double.infinity,
                    child: SfDateRangePicker(
                      view: DateRangePickerView.year,
                      allowViewNavigation: false,
                      selectionMode: DateRangePickerSelectionMode.single,
                      initialSelectedDate: initialDate,
                      initialDisplayDate: initialDate,
                      minDate: minDate,
                      maxDate: maxDate,
                      onSelectionChanged: (args) {
                        if (args.value is DateTime) {
                          applyMonthSelection(args.value as DateTime);
                        }
                      },
                      showActionButtons: false,
                      selectionColor: dialogContext.colorScheme.primary,
                      todayHighlightColor: dialogContext.colorScheme.primary,
                      backgroundColor: Colors.transparent,
                      headerStyle: DateRangePickerHeaderStyle(
                        backgroundColor: Colors.transparent,
                        textStyle: TextStyle(color: dialogContext.colorScheme.onSurface, fontWeight: FontWeight.bold),
                      ),
                      monthCellStyle: DateRangePickerMonthCellStyle(
                        textStyle: TextStyle(color: dialogContext.colorScheme.onSurface),
                        todayTextStyle: TextStyle(
                          color: dialogContext.colorScheme.primary,
                          fontWeight: FontWeight.bold,
                        ),
                        disabledDatesTextStyle: TextStyle(
                          color: dialogContext.colorScheme.onSurface.withValues(alpha: 0.35),
                        ),
                      ),
                      selectionTextStyle: TextStyle(color: dialogContext.colorScheme.onPrimary),
                    ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(Spacing.normal, Spacing.small, Spacing.normal, Spacing.normal),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      TextButton(
                        onPressed: () => dialogContext.pop(),
                        child: Text(
                          dialogContext.localizations.cancel,
                          style: TextStyle(
                            color: dialogContext.colorScheme.brightness == Brightness.dark
                                ? Colors.white
                                : dialogContext.colorScheme.onPrimaryContainer,
                            fontWeight: FontWeight.w600,
                            fontSize: 14,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
