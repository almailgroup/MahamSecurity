import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_helpers.dart';

class ManualEntryStatusHelper {
  ManualEntryStatusHelper._();

  static String label(int? value) {
    switch (value) {
      case 2:
        return AppLocalizations.current.attendanceApprovalApproved;
      case 3:
        return AppLocalizations.current.attendanceApprovalRejected;
      case 4:
        return AppLocalizations.current.cancelled;
      case 5:
        return AppLocalizations.current.replaced;
      case 6:
        return AppLocalizations.current.penaltyStatusRevoked;
      case 1:
      default:
        return AppLocalizations.current.attendanceApprovalPending;
    }
  }

  static const filterValues = <int?>[null, 1, 2, 3, 4, 6];

  static List<String> filterOptions() {
    return [AppLocalizations.current.all, label(1), label(2), label(3), label(4), label(6)];
  }

  static Color color(int? value, BuildContext context) {
    switch (value) {
      case 2:
        return StatusColor.of(context).success;
      case 3:
        return context.colorScheme.error;
      case 4:
        return context.colorScheme.onSurfaceVariant;
      case 6:
        return const Color(0xFFF5AF19);
      case 5:
      case 1:
      default:
        return const Color(0xFFF5AF19);
    }
  }

  static int? statusFromLocalizedLabel(String selectedLabel) {
    if (selectedLabel == AppLocalizations.current.all) return null;
    for (final value in [1, 2, 3, 4, 6]) {
      if (label(value) == selectedLabel) return value;
    }
    return null;
  }

  static bool isPending(int? value) {
    return value == null || value == 1;
  }

  static int? appliedAction(AttendanceApprovalModel item) {
    return item.appliedActionType ?? item.actionType;
  }

  /// Penalty, half day, and absent are the day-final manual actions a company can revoke.
  static bool isRevocableAction(int? action) {
    return action == 1 || action == 2 || action == 3;
  }

  /// Payroll Manual Attendance: pending requests, plus applied rows that are
  /// still the day's final action and can be revoked.
  static bool isPayrollReviewRow(AttendanceApprovalModel item) {
    if (item.status == 1) return true;
    return canRevokePenalty(item);
  }

  /// Only the request stamped as the day's current final manual action can be revoked.
  static bool canRevokePenalty(AttendanceApprovalModel item) {
    if (item.isDayFinalAttendanceAction != true) return false;
    if (item.status != 2) return false;
    return isRevocableAction(appliedAction(item));
  }

  static DayFinalOwnership? dayFinalOwnership(AttendanceApprovalModel item) {
    if (!isRevocableAction(appliedAction(item))) return null;
    if (item.isDayFinalAttendanceAction == true) return DayFinalOwnership.current;
    if (item.status == 6) return DayFinalOwnership.revoked;
    if (item.status == 5) return DayFinalOwnership.replaced;
    return null;
  }
}
