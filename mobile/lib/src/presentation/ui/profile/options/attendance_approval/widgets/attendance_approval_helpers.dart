import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';

class AttendanceApprovalStatusHelper {
  AttendanceApprovalStatusHelper._();

  static String label(int? value) {
    switch (value) {
      case 2:
        return AppLocalizations.current.attendanceApprovalApproved;
      case 3:
        return AppLocalizations.current.attendanceApprovalRejected;
      case 4:
        return AppLocalizations.current.escalated;
      case 1:
      default:
        return AppLocalizations.current.attendanceApprovalPending;
    }
  }

  static const filterValues = <int?>[null, 1, 2, 3];

  /// Site supervisor status can be Escalated. Company status cannot.
  static const siteFilterValues = <int?>[null, 1, 2, 3, 4];

  static List<String> filterOptions() {
    return [
      AppLocalizations.current.all,
      label(1),
      label(2),
      label(3),
      label(4),
    ];
  }

  static Color color(int? value, BuildContext context) {
    switch (value) {
      case 2:
        return StatusColor.of(context).success;
      case 3:
        return context.colorScheme.error;
      case 4:
        return AttendanceApprovalStatus.escalated.color;
      case 1:
      default:
        return const Color(0xFFF5AF19);
    }
  }

  static int? statusFromLocalizedLabel(String selectedLabel) {
    if (selectedLabel == AppLocalizations.current.all) return null;
    for (final value in [1, 2, 3, 4]) {
      if (label(value) == selectedLabel) return value;
    }
    return null;
  }

  static bool isPending(int? value) {
    return value == null || value == 1;
  }
}

class AttendanceApprovalFinalStatusHelper {
  AttendanceApprovalFinalStatusHelper._();

  static int? resolveStatus(AttendanceApprovalModel item) {
    return item.effectiveStatus ?? item.companyStatus ?? item.status;
  }

  static bool shouldShow(AttendanceApprovalModel item) {
    final status = resolveStatus(item);
    return status == 3;
  }

  static String? rejectionActionLabel(int? rejectionActionType) {
    return AttendanceRejectionActionType.fromValue(rejectionActionType)?.label;
  }
}

class AttendanceApprovalActionsHelper {
  AttendanceApprovalActionsHelper._();

  /// Site supervisor can act only while site approval is still pending.
  /// Company can still act while company approval is pending.
  static bool shouldShowInlineActions(AttendanceApprovalModel item, UserType? userType) {
    if (userType == UserType.siteSupervisor) {
      return AttendanceApprovalStatusHelper.isPending(item.siteStatus) &&
          AttendanceApprovalStatusHelper.isPending(item.companyStatus);
    }

    if (userType == UserType.company || userType == UserType.companyRole) {
      return AttendanceApprovalStatusHelper.isPending(item.companyStatus);
    }

    return false;
  }

  static int? companyStatusOf(AttendanceApprovalModel item) {
    return item.companyStatus ?? ((item.status == 2 || item.status == 3) ? item.status : null);
  }

  /// Half day, absent, and penalty are the day-final actions a company can revoke.
  static bool isRevocableRejectionAction(int? actionType) {
    return actionType == AttendanceRejectionActionType.fullDayAbsent.value ||
        actionType == AttendanceRejectionActionType.halfDayLeave.value ||
        actionType == AttendanceRejectionActionType.penalty.value;
  }

  /// Payroll Attendance Approvals: company-pending requests, plus rejected
  /// rows that are still the day's final action and can be revoked.
  static bool isPayrollAttendanceReviewRow(AttendanceApprovalModel item) {
    final companyStatus = companyStatusOf(item) ?? AttendanceApprovalStatus.pending.value;
    if (companyStatus == AttendanceApprovalStatus.pending.value) return true;
    if (item.penaltyRevoked == true) return false;
    if (item.isDayFinalAttendanceAction != true) return false;
    if (companyStatus != AttendanceApprovalStatus.rejected.value) return false;
    return isRevocableRejectionAction(item.rejectionActionType);
  }

  /// Only the request that owns the day's current final action can be revoked.
  static bool canRevokePenalty(AttendanceApprovalModel item) {
    if (item.penaltyRevoked == true) return false;
    if (item.isDayFinalAttendanceAction != true) return false;
    if (companyStatusOf(item) != 3) return false;
    return isRevocableRejectionAction(item.rejectionActionType);
  }

  /// Current stamp, an older rejection replaced by a newer final action, or a revoked one.
  static DayFinalOwnership? dayFinalOwnership(AttendanceApprovalModel item) {
    if (item.isDayFinalAttendanceAction == true) return DayFinalOwnership.current;
    if (companyStatusOf(item) != 3) return null;
    if (!isRevocableRejectionAction(item.rejectionActionType)) return null;
    if (item.penaltyRevoked == true) return DayFinalOwnership.revoked;
    return DayFinalOwnership.replaced;
  }
}

enum DayFinalOwnership { current, replaced, revoked }

class DayFinalOwnershipBadge extends StatelessWidget {
  const DayFinalOwnershipBadge({super.key, required this.ownership});

  final DayFinalOwnership ownership;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final (label, color) = switch (ownership) {
      DayFinalOwnership.current => (l10n.approvalCurrentFinalAction, StatusColor.of(context).success),
      DayFinalOwnership.replaced => (l10n.approvalReplacedByNewer, context.colorScheme.onSurfaceVariant),
      DayFinalOwnership.revoked => (l10n.approvalActionRevoked, StatusColor.of(context).warning),
    };

    return Align(
      alignment: AlignmentDirectional.centerStart,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: 2),
        decoration: BoxDecoration(
          color: color.applyOpacity(0.12),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: color.applyOpacity(0.4)),
        ),
        child: Text(
          label,
          style: context.textTheme.labelSmall?.copyWith(color: color, fontWeight: FontWeight.w600),
        ),
      ),
    );
  }
}

class AttendanceApprovalTypeHelper {
  AttendanceApprovalTypeHelper._();

  static String label(int? type) {
    switch (type) {
      case 1:
        return AppLocalizations.current.attendanceApprovalLateCheckIn;
      case 2:
        return AppLocalizations.current.attendanceApprovalEarlyCheckOut;
      default:
        return AppLocalizations.current.unknown;
    }
  }

  static String requestTypeLabel(int? type) {
    switch (type) {
      case 1:
        return AppLocalizations.current.attendanceApprovalLateCheckInTitle;
      case 2:
        return AppLocalizations.current.attendanceApprovalEarlyCheckOutTitle;
      default:
        return AppLocalizations.current.unknown;
    }
  }

  static String upperLabel(int? type) => label(type).toUpperCase();

  /// Compact two-line label for the list item center column.
  static String centerTypeLabel(int? type) {
    switch (type) {
      case 1:
        return AppLocalizations.current.attendanceApprovalLateCheckInCompact;
      case 2:
        return AppLocalizations.current.attendanceApprovalEarlyCheckOutCompact;
      default:
        return upperLabel(type);
    }
  }
}

class AttendanceApprovalDeviationHelper {
  AttendanceApprovalDeviationHelper._();

  static String formatDuration(int? minutes) {
    final totalMinutes = minutes ?? 0;
    if (totalMinutes <= 0) return '0m';

    final hours = totalMinutes ~/ 60;
    final remainingMinutes = totalMinutes % 60;

    if (hours == 0) return '${remainingMinutes}m';
    if (remainingMinutes == 0) return '${hours}h';
    return '${hours}h ${remainingMinutes}m';
  }

  static String? deviationDescription(int? type, int? minutes) {
    final totalMinutes = minutes ?? 0;
    if (totalMinutes <= 0) return null;

    final duration = formatDuration(minutes);
    return switch (type) {
      1 => AppLocalizations.current.attendanceApprovalArrivedLate(duration),
      2 => AppLocalizations.current.attendanceApprovalLeftEarly(duration),
      _ => duration,
    };
  }
}

enum AttendanceRejectionActionType {
  fullDayAbsent(1, 'Full Day Absent', 'Full Day'),
  halfDayLeave(2, 'Half Day Leave', 'Half Day'),
  penalty(3, 'Penalty Deduction', 'Penalty');

  const AttendanceRejectionActionType(this.value, this.label, this.badgeLabel);

  final int value;
  final String label;
  final String badgeLabel;

  static AttendanceRejectionActionType? fromValue(int? value) {
    return AttendanceRejectionActionType.values.firstWhereOrNull((element) => element.value == value);
  }

  String displayBadgeLabel() {
    switch (this) {
      case AttendanceRejectionActionType.fullDayAbsent:
        return AppLocalizations.current.attendanceApprovalAbsent;
      case AttendanceRejectionActionType.halfDayLeave:
        return AppLocalizations.current.attendanceApprovalHalfDay;
      case AttendanceRejectionActionType.penalty:
        return AppLocalizations.current.attendanceApprovalPenalty;
    }
  }

  String displayLabel() {
    switch (this) {
      case AttendanceRejectionActionType.fullDayAbsent:
        return AppLocalizations.current.attendanceApprovalFullDayAbsent;
      case AttendanceRejectionActionType.halfDayLeave:
        return AppLocalizations.current.attendanceApprovalHalfDayLeave;
      case AttendanceRejectionActionType.penalty:
        return AppLocalizations.current.attendanceApprovalPenaltyDeduction;
    }
  }
}

enum AttendanceEntryBadgeType {
  manual,
  repeatCheckIn,
  repeatCheckOut,
}

class AttendanceEntryBadgeHelper {
  AttendanceEntryBadgeHelper._();

  static List<AttendanceEntryBadgeType> entryBadges(AttendanceApprovalModel item) {
    final badges = <AttendanceEntryBadgeType>[];
    if (item.isManualEntry == true) badges.add(AttendanceEntryBadgeType.manual);
    if (item.isRepeatCheckIn == true) badges.add(AttendanceEntryBadgeType.repeatCheckIn);
    if (item.isRepeatCheckOut == true) badges.add(AttendanceEntryBadgeType.repeatCheckOut);
    return badges;
  }

  static String label(AttendanceEntryBadgeType type) {
    switch (type) {
      case AttendanceEntryBadgeType.manual:
        return AppLocalizations.current.attendanceApprovalManualEntry;
      case AttendanceEntryBadgeType.repeatCheckIn:
        return AppLocalizations.current.attendanceApprovalAgainCheckIn;
      case AttendanceEntryBadgeType.repeatCheckOut:
        return AppLocalizations.current.attendanceApprovalAgainCheckOut;
    }
  }

  static IconData icon(AttendanceEntryBadgeType type) {
    switch (type) {
      case AttendanceEntryBadgeType.manual:
        return Icons.edit_outlined;
      case AttendanceEntryBadgeType.repeatCheckIn:
      case AttendanceEntryBadgeType.repeatCheckOut:
        return Icons.repeat;
    }
  }
}

class ShiftContextHelper {
  ShiftContextHelper._();

  static bool hasDisplayableExistingActions(AttendanceApprovalModel? model) {
    return model?.shiftContext?.displayableExistingActions?.isNotEmpty ?? false;
  }

  static bool hasExistingActions(AttendanceApprovalModel? model) {
    return hasDisplayableExistingActions(model);
  }

  static String getWarningMessage(ShiftContext? shiftContext) {
    final key = shiftContext?.warningMessageKey;
    if (key != null && key.isNotEmpty) {
      // TODO: Add localization based on warningMessageKey
    }
    return AppLocalizations.current.attendanceApprovalExistingActionsWarning;
  }
}
