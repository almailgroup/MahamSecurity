import 'package:flutter/material.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/approve_attendance_dialog.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/reject_attendance_dialog.dart';

abstract final class AttendanceApprovalActions {
  AttendanceApprovalActions._();

  static Future<void> showApproveDialog({
    required BuildContext context,
    required AttendanceApprovalModel item,
    required Future<bool> Function() onApprove,
    String? successMessage,
    ShiftContext? shiftContext,
  }) async {
    FocusManager.instance.primaryFocus?.unfocus();
    final result = await showApproveAttendanceDialog(
      context: context,
      item: item,
      shiftContext: shiftContext,
    );
    if (result != true || !context.mounted) return;

    await WidgetsBinding.instance.endOfFrame;
    if (!context.mounted) return;

    final success = await onApprove();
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
    required Future<bool> Function(RejectAttendanceDialogResult result) onReject,
    String? successMessage,
    ShiftContext? shiftContext,
  }) async {
    FocusManager.instance.primaryFocus?.unfocus();
    final result = await showRejectAttendanceDialog(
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
}
