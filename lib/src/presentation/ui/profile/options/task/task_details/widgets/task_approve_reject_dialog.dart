import 'dart:ui';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';

Future<bool?> showTaskApproveRejectDialog({
  required BuildContext context,
  required bool isApprove,
}) {
  return showDialog<bool?>(
    context: context,
    builder: (context) => _TaskApproveRejectDialog(isApprove: isApprove),
  );
}

class _TaskApproveRejectDialog extends StatefulWidget {
  const _TaskApproveRejectDialog({required this.isApprove});

  final bool isApprove;

  @override
  State<_TaskApproveRejectDialog> createState() => _TaskApproveRejectDialogState();
}

class _TaskApproveRejectDialogState extends State<_TaskApproveRejectDialog> {
  void _close([bool? result]) {
    FocusManager.instance.primaryFocus?.unfocus();
    Navigator.of(context).pop(result);
  }

  void _confirm() {
    _close(true);
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    
    final isApprove = widget.isApprove;
    
    final title = isApprove ? localizations.approveTaskTitle : localizations.rejectTaskTitle;
    final subtitle = isApprove ? localizations.approveTaskConfirm : localizations.rejectTaskConfirm;
    final confirmText = isApprove ? localizations.approve : localizations.reject;
    final buttonColor = isApprove ? TaskApprovalStatus.approved.color : colorScheme.error;

    return BackdropFilter(
      filter: ImageFilter.blur(sigmaX: 5, sigmaY: 5),
      child: Dialog(
        insetPadding: const EdgeInsets.all(Spacing.normal),
        clipBehavior: Clip.hardEdge,
        backgroundColor: colorScheme.surface,
        child: ConstrainedBox(
          constraints: LayoutConstraints.modalDialog,
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                DialogHeader(
                  title: Text(
                    title,
                    style: textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  hasCloseButton: true,
                  onClose: _close,
                ),
                const Divider(height: 1),
                Padding(
                  padding: const EdgeInsets.all(Spacing.normal),
                  child: Column(
                    spacing: Spacing.normal,
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.center,
                    children: [
                      Center(
                        child: Container(
                          height: 100,
                          width: 100,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(color: const Color(0xFFE6A369), width: 4), // The warning orange from screenshot
                          ),
                          child: const Center(
                            child: Text(
                              '!',
                              style: TextStyle(
                                color: Color(0xFFE6A369),
                                fontSize: 60,
                                fontWeight: FontWeight.w400,
                              ),
                            ),
                          ),
                        ),
                      ),
                      const Gap(Spacing.small),
                      Text(
                        subtitle,
                        style: textTheme.bodyMedium?.copyWith(
                          color: colorScheme.onSurface.applyOpacity(0.7),
                        ),
                        textAlign: TextAlign.center,
                      ),
                      const Gap(Spacing.small),
                      Row(
                        spacing: Spacing.small,
                        children: [
                          Expanded(
                            child: ElevatedButton(
                              onPressed: _close,
                              style: ElevatedButtonSecondaryStyle(context),
                              child: Text(localizations.cancel),
                            ),
                          ),
                          Expanded(
                            child: ElevatedButton(
                              onPressed: _confirm,
                              style: ElevatedButtonPrimaryStyle(context, buttonColor: buttonColor),
                              child: Text(confirmText),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class RescheduleTaskResult {
  final String reason;
  final String date;

  RescheduleTaskResult({required this.reason, required this.date});
}

Future<RescheduleTaskResult?> showTaskRescheduleDialog({
  required BuildContext context,
  DateTime? maxDate,
}) {
  return showDialog<RescheduleTaskResult?>(
    context: context,
    builder: (context) => _TaskRescheduleDialog(maxDate: maxDate),
  );
}

class _TaskRescheduleDialog extends StatefulWidget {
  final DateTime? maxDate;
  const _TaskRescheduleDialog({this.maxDate});

  @override
  State<_TaskRescheduleDialog> createState() => _TaskRescheduleDialogState();
}

class _TaskRescheduleDialogState extends State<_TaskRescheduleDialog> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _reasonController;
  late final TextEditingController _dateController;
  DateTime? _selectedDate;

  @override
  void initState() {
    super.initState();
    _reasonController = TextEditingController();
    _dateController = TextEditingController();
  }

  @override
  void dispose() {
    _reasonController.dispose();
    _dateController.dispose();
    super.dispose();
  }

  void _close([RescheduleTaskResult? result]) {
    FocusManager.instance.primaryFocus?.unfocus();
    Navigator.of(context).pop(result);
  }

  void _submit() {
    if (_formKey.currentState?.validate() ?? false) {
      _close(RescheduleTaskResult(
        reason: _reasonController.text.trim(),
        date: DateFormat('yyyy-MM-dd').format(_selectedDate!),
      ));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    const goldColor = Color(0xFFE5A638);

    return BackdropFilter(
      filter: ImageFilter.blur(sigmaX: 5, sigmaY: 5),
      child: Dialog(
        insetPadding: const EdgeInsets.all(Spacing.normal),
        clipBehavior: Clip.hardEdge,
        backgroundColor: colorScheme.surface,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        child: ConstrainedBox(
          constraints: LayoutConstraints.modalDialog,
          child: Padding(
            padding: const EdgeInsets.all(Spacing.normal),
            child: Form(
              key: _formKey,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  RichText(
                    text: TextSpan(
                      text: '${l10n.rescheduledReason} ',
                      style: textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.bold,
                        color: colorScheme.onSurface,
                      ),
                      children: const [
                        TextSpan(
                          text: '*',
                          style: TextStyle(color: Colors.red, fontWeight: FontWeight.bold),
                        ),
                      ],
                    ),
                  ),
                  const Gap(Spacing.small),
                  TextFormField(
                    controller: _reasonController,
                    decoration: InputDecoration(
                      hintText: l10n.rescheduledReason,
                      hintStyle: textTheme.bodyMedium?.copyWith(
                        color: colorScheme.onSurface.applyOpacity(0.4),
                      ),
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: Spacing.medium,
                        vertical: Spacing.small + 2,
                      ),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(10),
                        borderSide: BorderSide(color: colorScheme.outline),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(10),
                        borderSide: BorderSide(color: colorScheme.outline.applyOpacity(0.5)),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(10),
                        borderSide: const BorderSide(color: goldColor, width: 1.5),
                      ),
                    ),
                    validator: (val) {
                      final reason = val?.trim() ?? '';
                      if (reason.isEmpty) {
                        return l10n.pleaseEnterRescheduledReason;
                      }
                      if (reason.length < 10) {
                        return l10n.minimumMinlengthCharactersRequired(10);
                      }
                      if (reason.length > 250) {
                        return l10n.maximumMaxlengthCharactersOnlyAllowed(250);
                      }
                      return null;
                    },
                  ),
                  const Gap(Spacing.medium),
                  RichText(
                    text: TextSpan(
                      text: 'Reschedule Date ',
                      style: textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.bold,
                        color: colorScheme.onSurface,
                      ),
                      children: const [
                        TextSpan(
                          text: '*',
                          style: TextStyle(color: Colors.red, fontWeight: FontWeight.bold),
                        ),
                      ],
                    ),
                  ),
                  const Gap(Spacing.small),
                  TextFormField(
                    controller: _dateController,
                    readOnly: true,
                    onTap: () async {
                      final now = DateTime.now();
                      final firstDate = DateTime(now.year, now.month, now.day);
                      DateTime lastDate = widget.maxDate ?? firstDate.add(const Duration(days: 365));
                      
                      if (lastDate.isBefore(firstDate)) {
                        lastDate = firstDate;
                      }

                      DateTime initialDate = _selectedDate ?? firstDate;
                      if (initialDate.isAfter(lastDate)) {
                        initialDate = lastDate;
                      } else if (initialDate.isBefore(firstDate)) {
                        initialDate = firstDate;
                      }

                      final picked = await showDatePicker(
                        context: context,
                        initialDate: initialDate,
                        firstDate: firstDate,
                        lastDate: lastDate,
                      );
                      if (picked != null) {
                        setState(() {
                          _selectedDate = picked;
                          _dateController.text = DateFormat('dd-MM-yyyy').format(picked);
                        });
                      }
                    },
                    decoration: InputDecoration(
                      hintText: l10n.selectDate,
                      hintStyle: textTheme.bodyMedium?.copyWith(
                        color: colorScheme.onSurface.applyOpacity(0.4),
                      ),
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: Spacing.medium,
                        vertical: Spacing.small + 2,
                      ),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(10),
                        borderSide: BorderSide(color: colorScheme.outline),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(10),
                        borderSide: BorderSide(color: colorScheme.outline.applyOpacity(0.5)),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(10),
                        borderSide: const BorderSide(color: goldColor, width: 1.5),
                      ),
                    ),
                    validator: (val) {
                      if (val == null || val.trim().isEmpty) {
                        return l10n.required;
                      }
                      return null;
                    },
                  ),
                  const Gap(Spacing.medium),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      OutlinedButton(
                        onPressed: _close,
                        style: OutlinedButton.styleFrom(
                          side: BorderSide(color: colorScheme.outline.applyOpacity(0.4)),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
                        ),
                        child: Text(
                          l10n.cancel,
                          style: textTheme.labelLarge?.copyWith(
                            color: colorScheme.onSurface,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                      const Gap(Spacing.small),
                      ElevatedButton(
                        onPressed: _submit,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: goldColor,
                          foregroundColor: Colors.white,
                          elevation: 0,
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
                        ),
                        child: Text(
                          l10n.reschedule,
                          style: textTheme.labelLarge?.copyWith(
                            color: Colors.white,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
