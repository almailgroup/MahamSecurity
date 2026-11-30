import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/data/model/penalty_option_model.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/data/repository/penalty_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_request_details_box.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/cascade_action_note.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/widgets/manual_entry_shift_detail_accordion.dart';
import 'package:security_saas/src/utils/input_formatters.dart';

Future<RejectAttendanceDialogResult?> showRejectAttendanceDialog({
  required BuildContext context,
  required AttendanceApprovalModel item,
  ShiftContext? shiftContext,
}) {
  return showDialog<RejectAttendanceDialogResult?>(
    context: context,
    builder: (context) => _RejectAttendanceDialog(item: item, shiftContext: shiftContext),
  );
}

class _RejectAttendanceDialog extends StatefulWidget {
  const _RejectAttendanceDialog({required this.item, this.shiftContext});

  final AttendanceApprovalModel item;
  final ShiftContext? shiftContext;

  @override
  State<_RejectAttendanceDialog> createState() => _RejectAttendanceDialogState();
}

class _RejectAttendanceDialogState extends State<_RejectAttendanceDialog> {
  late final TextEditingController _reasonController;
  late final TextEditingController _penaltyController;
  final _formKey = GlobalKey<FormState>();
  AttendanceRejectionActionType _selectedType = AttendanceRejectionActionType.fullDayAbsent;
  List<PenaltyOptionModel> _penaltyOptions = [];
  PenaltyOptionModel? _penaltyOption;
  bool _loadingPenalties = false;

  @override
  void initState() {
    super.initState();
    _reasonController = TextEditingController();
    _penaltyController = TextEditingController();
  }

  @override
  void dispose() {
    final reasonController = _reasonController;
    final penaltyController = _penaltyController;
    super.dispose();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      reasonController.dispose();
      penaltyController.dispose();
    });
  }

  void _close([RejectAttendanceDialogResult? result]) {
    FocusManager.instance.primaryFocus?.unfocus();
    Navigator.of(context).pop(result);
  }

  Future<void> _loadPenaltyOptions() async {
    if (_penaltyOptions.isNotEmpty || _loadingPenalties) return;
    setState(() => _loadingPenalties = true);
    try {
      final options = await context.read<PenaltyRepository>().getActivePenaltyOptions();
      if (!mounted) return;
      setState(() => _penaltyOptions = options);
    } catch (error) {
      if (mounted) showErrorMessage(context: context, content: _penaltyOptionsError(error));
    } finally {
      if (mounted) setState(() => _loadingPenalties = false);
    }
  }

  void _onRejectionActionChanged(AttendanceRejectionActionType? value) {
    if (value == null || value == _selectedType) return;
    setState(() {
      _selectedType = value;
      if (value != AttendanceRejectionActionType.penalty) {
        _penaltyOption = null;
        _penaltyController.clear();
      }
    });
    if (value == AttendanceRejectionActionType.penalty) {
      _loadPenaltyOptions();
    }
  }

  String _penaltyOptionsError(Object error) {
    if (error is InvalidResponseException) {
      final message = error.message?.trim();
      if (message != null && message.isNotEmpty) return message;
    }
    if (error is RequestProcessingException) return error.message;
    return error.toString();
  }

  String _penaltyOptionLabel(PenaltyOptionModel? option) {
    if (option == null) return '';
    final languageCode = Localizations.localeOf(context).languageCode;
    final name = option.localizedName(languageCode);
    final amount = option.amount;
    if (amount != null && amount > 0) {
      return '$name (${amount.toStringAsFixed(2)})';
    }
    return name;
  }

  void _submit() {
    if (_selectedType == AttendanceRejectionActionType.penalty && _loadingPenalties) return;
    if (!(_formKey.currentState?.validate() ?? false)) return;

    final showPenaltyField = _selectedType == AttendanceRejectionActionType.penalty;
    if (showPenaltyField && _penaltyOption == null) {
      showErrorMessage(context: context, content: context.localizations.penaltyPleaseSelectOption);
      return;
    }
    _close(
      RejectAttendanceDialogResult(
        rejectionReason: _reasonController.text.trim(),
        rejectionActionType: _selectedType.value,
        penaltyAmount: showPenaltyField ? num.tryParse(_penaltyController.text.trim()) : null,
        penaltyOptionId: showPenaltyField ? _penaltyOption?.id : null,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final showPenaltyField = _selectedType == AttendanceRejectionActionType.penalty;
    final shiftContext = widget.shiftContext;

    return CommonAlertDialog(
      title: l10n.rejectionReason,
      hasCloseButton: true,
      onClose: _close,
      positiveButton: ModalButton(label: l10n.reject, onPressed: _submit),
      positiveButtonColor: colorScheme.error,
      negativeButton: ModalButton(label: l10n.cancel, onPressed: _close),
      customContent: SingleChildScrollView(
        child: Padding(
          padding: const EdgeInsets.all(Spacing.normal),
          child: Form(
            key: _formKey,
            child: Column(
              spacing: Spacing.normal,
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                AttendanceRequestDetailsBox(item: widget.item, shiftContext: shiftContext),
                if (shiftContext != null && shiftContext.displayableExistingActions?.isNotEmpty == true) ...[
                  const Gap(Spacing.normal),
                  ManualEntryShiftDetailAccordion(
                    shiftContext: shiftContext,
                    timezone: RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone(),
                    showGuardShiftDetails: false,
                    title: l10n.existingActionsFound,
                    descriptionWidget: Container(
                      padding: const EdgeInsets.all(Spacing.small),
                      decoration: BoxDecoration(
                        color: colorScheme.onSurface.applyOpacity(0.04),
                        borderRadius: ShapeBorderRadius.small,
                        border: Border.all(color: colorScheme.outline.applyOpacity(0.2)),
                      ),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Icon(Icons.info_outline, size: 16, color: colorScheme.onSurface.applyOpacity(0.7)),
                          const Gap(Spacing.small),
                          Expanded(
                            child: Text(
                              ShiftContextHelper.getWarningMessage(shiftContext),
                              style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface.applyOpacity(0.7)),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
                const CommonDivider(paddingSize: Spacing.none),
                _RequiredFieldLabel(label: l10n.attendanceApprovalRejectionAction),
                RadioGroup<AttendanceRejectionActionType>(
                  groupValue: _selectedType,
                  onChanged: _onRejectionActionChanged,
                  child: Column(
                    children: AttendanceRejectionActionType.values
                        .map(
                          (type) => RadioListTile<AttendanceRejectionActionType>(
                            contentPadding: EdgeInsets.zero,
                            dense: true,
                            visualDensity: VisualDensity.compact,
                            title: Text(type.displayLabel(), style: textTheme.bodyMedium),
                            value: type,
                          ),
                        )
                        .toList(),
                  ),
                ),
                if ((shiftContext?.existingRequestActions?.length ?? 0) > 1) const CascadeActionNote(),
                if (showPenaltyField) ...[
                  if (_loadingPenalties)
                    const LoadingIndicator(size: 24)
                  else
                    InputFieldDecoration(
                      labelText: l10n.penaltyOption,
                      isRequired: true,
                      child: CustomDropDown<PenaltyOptionModel>(
                        items: _penaltyOptions,
                        value: _penaltyOption,
                        hintText: l10n.selectPenaltyOption,
                        itemModel: _penaltyOptionLabel,
                        validator: (value) {
                          if (!showPenaltyField) return null;
                          if (value == null) return l10n.penaltyPleaseSelectOption;
                          return null;
                        },
                        onChanged: (value) {
                          setState(() {
                            _penaltyOption = value;
                            final amount = value?.amount;
                            if (amount != null && amount > 0) {
                              _penaltyController.text = amount.toStringAsFixed(2);
                            }
                          });
                        },
                      ),
                    ),
                  InputFieldDecoration(
                    labelText: '${l10n.attendanceApprovalPenaltyAmountRequired} *',
                    child: CommonTextField(
                      controller: _penaltyController,
                      enabled: _penaltyOption != null,
                      keyboardType: const TextInputType.numberWithOptions(decimal: true),
                      inputFormatters: [DecimalTextInputFormatter(decimalRange: 2)],
                      hintText: l10n.attendanceApprovalEnterPenaltyAmount,
                      validator: (value) {
                        if (!showPenaltyField) return null;
                        if (value == null || value.trim().isEmpty) {
                          return l10n.attendanceApprovalPenaltyAmountEmptyError;
                        }
                        final amount = num.tryParse(value.trim());
                        if (amount == null || amount <= 0) {
                          return l10n.attendanceApprovalEnterValidAmount;
                        }
                        return null;
                      },
                    ),
                  ),
                ],
                _RequiredFieldLabel(label: l10n.attendanceApprovalEnterRejectionReason),
                CommonTextField(
                  controller: _reasonController,
                  maxLines: 3,
                  hintText: l10n.attendanceApprovalEnterRejectionReason,
                  validator: (value) {
                    if (value == null || value.trim().isEmpty) {
                      return l10n.attendanceApprovalReasonEmptyError;
                    }
                    return null;
                  },
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _RequiredFieldLabel extends StatelessWidget {
  const _RequiredFieldLabel({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final errorColor = context.colorScheme.error;

    return Text.rich(
      TextSpan(
        children: [
          TextSpan(
            text: label,
            style: textTheme.labelMedium?.copyWith(fontWeight: FontWeight.bold, color: context.colorScheme.onSurface),
          ),
          TextSpan(
            text: ' *',
            style: textTheme.labelMedium?.copyWith(fontWeight: FontWeight.bold, color: errorColor),
          ),
        ],
      ),
    );
  }
}

class RejectAttendanceDialogResult {
  const RejectAttendanceDialogResult({
    required this.rejectionReason,
    required this.rejectionActionType,
    this.penaltyAmount,
    this.penaltyOptionId,
  });

  final String rejectionReason;
  final int rejectionActionType;
  final num? penaltyAmount;
  final String? penaltyOptionId;
}
