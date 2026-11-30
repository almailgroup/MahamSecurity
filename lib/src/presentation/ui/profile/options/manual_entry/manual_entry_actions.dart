import 'package:flutter/material.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/widgets/manual_entry_approve_dialog.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/widgets/manual_entry_reject_dialog.dart';

abstract final class ManualEntryActions {
  ManualEntryActions._();

  static Future<void> showApproveDialog({
    required BuildContext context,
    required AttendanceApprovalModel item,
    required Future<bool> Function(ApproveManualEntryDialogResult result) onApprove,
    String? successMessage,
    ShiftContext? shiftContext,
  }) async {
    FocusManager.instance.primaryFocus?.unfocus();
    final result = await showApproveManualEntryDialog(
      context: context,
      item: item,
      shiftContext: shiftContext,
    );
    if (result == null || !context.mounted) return;

    await WidgetsBinding.instance.endOfFrame;
    if (!context.mounted) return;

    final success = await onApprove(result);
    if (!context.mounted) return;
    if (success) {
      showSuccessMessage(
        context: context,
        content: successMessage ?? context.localizations.attendanceApprovalApprovedSuccess,
      );
    }
  }

  static Future<void> showRejectFlow({
    required BuildContext context,
    required AttendanceApprovalModel item,
    required Future<bool> Function(RejectManualEntryDialogResult result) onReject,
    String? successMessage,
    ShiftContext? shiftContext,
  }) async {
    FocusManager.instance.primaryFocus?.unfocus();
    final result = await showRejectManualEntryDialog(
      context: context,
      item: item,
      shiftContext: shiftContext,
    );
    if (result == null || !context.mounted) return;

    await WidgetsBinding.instance.endOfFrame;
    if (!context.mounted) return;

    final success = await onReject(result);
    if (!context.mounted) return;
    if (success) {
      showSuccessMessage(
        context: context,
        content: successMessage ?? context.localizations.attendanceApprovalRejectedSuccess,
      );
    }
  }

  static Future<void> showCancelDialog({
    required BuildContext context,
    required Future<bool> Function() onCancel,
    String? successMessage,
  }) async {
    FocusManager.instance.primaryFocus?.unfocus();
    final l10n = context.localizations;

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) {
        return CustomAlertDialog(
          icon: Container(
            width: 72,
            height: 72,
            decoration: const BoxDecoration(
              shape: BoxShape.circle,
              color: Color(0xFFE8913A),
            ),
            child: const Icon(Icons.priority_high_rounded, color: Colors.white, size: 40),
          ),
          title: l10n.cancelManualEntryRequestTitle,
          description: l10n.cancelManualEntryRequestDesc,
          action: Row(
            spacing: Spacing.small,
            children: [
              Flexible(
                child: ElevatedButton(
                  onPressed: () => Navigator.of(dialogContext).pop(true),
                  style: ElevatedButtonPrimaryStyle(dialogContext),
                  child: Text(l10n.yesLabel),
                ),
              ),
              Flexible(
                child: ElevatedButton(
                  onPressed: () => Navigator.of(dialogContext).pop(false),
                  style: ElevatedButtonSecondaryStyle(dialogContext),
                  child: Text(l10n.cancel),
                ),
              ),
            ],
          ),
        );
      },
    );

    if (confirmed != true || !context.mounted) return;

    await WidgetsBinding.instance.endOfFrame;
    if (!context.mounted) return;

    final success = await onCancel();
    if (!context.mounted) return;
    if (success) {
      showSuccessMessage(
        context: context,
        content: successMessage ?? l10n.manualEntryCancelledSuccess,
      );
    }
  }
}
