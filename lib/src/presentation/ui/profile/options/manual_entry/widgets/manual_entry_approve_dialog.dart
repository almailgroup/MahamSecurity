import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_request_details_box.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/cascade_action_note.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/widgets/manual_entry_shift_detail_accordion.dart';
import 'package:security_saas/src/utils/input_formatters.dart';

class ApproveManualEntryDialogResult {
  const ApproveManualEntryDialogResult({
    this.appliedActionType,
    this.appliedCheckInTime,
    this.appliedCheckOutTime,
    this.appliedPenaltyAmount,
  });

  final int? appliedActionType;
  final String? appliedCheckInTime;
  final String? appliedCheckOutTime;
  final num? appliedPenaltyAmount;
}

Future<ApproveManualEntryDialogResult?> showApproveManualEntryDialog({
  required BuildContext context,
  required AttendanceApprovalModel item,
  ShiftContext? shiftContext,
}) {
  return showDialog<ApproveManualEntryDialogResult?>(
    context: context,
    builder: (context) => _ApproveManualEntryDialog(item: item, shiftContext: shiftContext),
  );
}

class _ApproveManualEntryDialog extends StatefulWidget {
  const _ApproveManualEntryDialog({required this.item, this.shiftContext});

  final AttendanceApprovalModel item;
  final ShiftContext? shiftContext;

  @override
  State<_ApproveManualEntryDialog> createState() => _ApproveManualEntryDialogState();
}

class _ApproveManualEntryDialogState extends State<_ApproveManualEntryDialog> {
  late bool _isDeleteRequest;
  late int _appliedActionType;
  late final TextEditingController _penaltyController;
  final _formKey = GlobalKey<FormState>();

  TimeOfDay? _checkInTime;
  TimeOfDay? _checkOutTime;

  @override
  void initState() {
    super.initState();
    _isDeleteRequest = widget.item.actionType == 4;
    _appliedActionType = _isDeleteRequest
        ? 4
        : (widget.item.actionType ?? 1); // Default to Penalty Deduction (1) if unknown
    if (_appliedActionType == 4 && !_isDeleteRequest) {
      _appliedActionType = 1;
    }

    _penaltyController = TextEditingController(text: widget.item.penaltyAmount?.toString() ?? '');

    if (widget.item.checkInTime?.isNotEmpty == true) {
      _checkInTime = _parseTime(widget.item.checkInTime!);
    }
    if (widget.item.checkOutTime?.isNotEmpty == true) {
      _checkOutTime = _parseTime(widget.item.checkOutTime!);
    }
  }

  @override
  void dispose() {
    _penaltyController.dispose();
    super.dispose();
  }

  TimeOfDay? _parseTime(String timeStr) {
    try {
      final parts = timeStr.split(':');
      if (parts.length >= 2) {
        return TimeOfDay(hour: int.parse(parts[0]), minute: int.parse(parts[1]));
      }
    } catch (_) {}
    return null;
  }

  String _formatTimeOfDay(TimeOfDay? time) {
    if (time == null) return '';
    return '${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')}';
  }

  String _formatDisplayTime(TimeOfDay? time) {
    if (time == null) return '';
    final dt = DateTime(2000, 1, 1, time.hour, time.minute);
    return DateFormat('hh:mm a').format(dt);
  }

  // unused method removed

  void _close([ApproveManualEntryDialogResult? result]) {
    FocusManager.instance.primaryFocus?.unfocus();
    Navigator.of(context).pop(result);
  }

  void _submit() {
    if (_isDeleteRequest) {
      _close(const ApproveManualEntryDialogResult(appliedActionType: null));
      return;
    }

    if (!(_formKey.currentState?.validate() ?? false)) return;

    final showTimes = _appliedActionType != 3; // Not Absent
    final showPenalty = _appliedActionType == 1; // Penalty Deduction
    final l10n = context.localizations;

    if (showTimes && (_checkInTime == null || _checkOutTime == null)) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(l10n.pleaseSelectBothCheckInAndCheckOutTimes)));
      return;
    }

    _close(
      ApproveManualEntryDialogResult(
        appliedActionType: _appliedActionType,
        appliedCheckInTime: showTimes ? _formatTimeOfDay(_checkInTime) : null,
        appliedCheckOutTime: showTimes ? _formatTimeOfDay(_checkOutTime) : null,
        appliedPenaltyAmount: showPenalty ? num.tryParse(_penaltyController.text.trim()) : null,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final shiftContext = widget.shiftContext;

    final showTimes = !_isDeleteRequest && _appliedActionType != 3; // 3 = Absent
    final showPenalty = !_isDeleteRequest && _appliedActionType == 1; // 1 = Penalty Deduction

    return CommonAlertDialog(
      title: l10n.approveRequest,
      hasCloseButton: true,
      onClose: _close,
      positiveButton: ModalButton(label: _isDeleteRequest ? l10n.approve : l10n.submit, onPressed: _submit),
      positiveButtonColor: AppColors.greenColor,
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
                if (shiftContext != null && shiftContext.displayableExistingActions?.isNotEmpty == true)
                  Padding(
                    padding: const EdgeInsets.only(top: Spacing.normal),
                    child: ManualEntryShiftDetailAccordion(
                      shiftContext: shiftContext,
                      timezone: RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone(),
                      showGuardShiftDetails: false,
                    ),
                  ),

                Text(
                  _isDeleteRequest
                      ? 'Are you sure you want to approve this request to delete the attendance?'
                      : 'Review the details below and select the appropriate action to apply.',
                  style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface.applyOpacity(0.7)),
                ),

                if (!_isDeleteRequest) ...[
                  Container(
                    padding: const EdgeInsets.all(Spacing.medium),
                    decoration: BoxDecoration(
                      color: colorScheme.surfaceContainerHighest.applyOpacity(0.3),
                      borderRadius: ShapeBorderRadius.small,
                      border: Border.all(color: colorScheme.outline.applyOpacity(0.2)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      spacing: Spacing.small,
                      children: [
                        _InfoRow(label: l10n.employee, value: widget.item.guard?.name ?? '—'),
                        _InfoRow(
                          label: l10n.date,
                          value: widget.item.displayScheduledTime != null
                              ? DateFormat('dd-MM-yyyy').format(widget.item.displayScheduledTime!)
                              : '—',
                        ),
                        _InfoRow(label: 'Shift Time', value: widget.item.manualEntryShiftString),
                        _InfoRow(label: 'Site Action', value: widget.item.manualEntryActionLabel),
                      ],
                    ),
                  ),

                  const _RequiredFieldLabel(label: 'Company Action'),
                  RadioGroup<int>(
                    groupValue: _appliedActionType,
                    onChanged: (val) {
                      if (val != null) setState(() => _appliedActionType = val);
                    },
                    child: Column(
                      children:
                          [
                                (value: 1, label: l10n.attendanceApprovalPenaltyDeduction),
                                (value: 2, label: l10n.attendanceApprovalHalfDayLeave),
                                (value: 3, label: l10n.attendanceApprovalFullDayAbsent),
                              ]
                              .map(
                                (option) => RadioListTile<int>(
                                  contentPadding: EdgeInsets.zero,
                                  dense: true,
                                  visualDensity: VisualDensity.compact,
                                  activeColor: colorScheme.primary,
                                  title: Text(option.label, style: textTheme.bodyMedium),
                                  value: option.value,
                                ),
                              )
                              .toList(),
                    ),
                  ),
                  if (((shiftContext?.existingRequestActions?.length ??
                          shiftContext?.dayRequests?.length ??
                          shiftContext?.displayableExistingActions?.length ??
                          0)) >
                      1)
                    const CascadeActionNote(),

                  if (showTimes)
                    Row(
                      spacing: Spacing.medium,
                      children: [
                        Expanded(
                          child: InputFieldDecoration(
                            labelText: l10n.checkIn,
                            child: CommonTextField(
                              controller: TextEditingController(text: _formatDisplayTime(_checkInTime)),
                              readOnly: true,
                              hintText: l10n.selectTime,
                              suffixIcon: const Icon(Icons.access_time, size: 20),
                              onTap: () async {
                                final res = await showTimePicker(
                                  context: context,
                                  initialTime: _checkInTime ?? TimeOfDay.now(),
                                );
                                if (res != null) setState(() => _checkInTime = res);
                              },
                            ),
                          ),
                        ),
                        Expanded(
                          child: InputFieldDecoration(
                            labelText: l10n.checkOut,
                            child: CommonTextField(
                              controller: TextEditingController(text: _formatDisplayTime(_checkOutTime)),
                              readOnly: true,
                              hintText: l10n.selectTime,
                              suffixIcon: const Icon(Icons.access_time, size: 20),
                              onTap: () async {
                                final res = await showTimePicker(
                                  context: context,
                                  initialTime: _checkOutTime ?? TimeOfDay.now(),
                                );
                                if (res != null) setState(() => _checkOutTime = res);
                              },
                            ),
                          ),
                        ),
                      ],
                    ),

                  if (showPenalty)
                    InputFieldDecoration(
                      labelText: '${l10n.attendanceApprovalPenaltyAmountRequired} *',
                      child: CommonTextField(
                        controller: _penaltyController,
                        keyboardType: const TextInputType.numberWithOptions(decimal: true),
                        inputFormatters: [DecimalTextInputFormatter(decimalRange: 2)],
                        hintText: l10n.attendanceApprovalEnterPenaltyAmount,
                        validator: (value) {
                          if (!showPenalty) return null;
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
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 100,
          child: Text(
            '$label:',
            style: context.textTheme.labelMedium?.copyWith(
              fontWeight: FontWeight.w600,
              color: context.colorScheme.onSurface.applyOpacity(0.7),
            ),
          ),
        ),
        Expanded(
          child: Text(value, style: context.textTheme.labelMedium?.copyWith(color: context.colorScheme.onSurface)),
        ),
      ],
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
