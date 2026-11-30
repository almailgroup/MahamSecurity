import 'package:flutter/material.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_helpers.dart';
import 'package:security_saas/src/utils/enum.dart';

class AttendanceApprovalActionUiHelper {
  AttendanceApprovalActionUiHelper._();

  /// Matches backend AttendanceShiftHistoryEventType.ACTION_REVOKED.
  static const historyEventRevoked = 4;

  static bool isApprovalHistoryRevokeEntry(RequestActionHistoryEntry entry) {
    return entry.eventType == historyEventRevoked || entry.newActionLabel == 'Revoked';
  }

  static String formatApprovalActorDisplay(BuildContext context, String? name, int? userType) {
    final displayName = name?.trim() ?? '—';
    if (displayName.isEmpty) return '—';

    final l10n = context.localizations;
    String? role;

    if (userType == UserType.company.value) {
      role = l10n.companyLabel;
    } else if (userType == UserType.siteSupervisor.value) {
      role = l10n.siteSupervisor;
    } else if (userType == UserType.admin.value || userType == UserType.subAdmin.value) {
      role = l10n.admin;
    }

    if (role == null || role == '—') return displayName;
    return '$displayName ($role)';
  }

  static String formatRejectionActionLabel(BuildContext context, int? actionType, num? penaltyAmount) {
    final l10n = context.localizations;
    if (actionType == null) return l10n.attendanceApprovalPending;

    if (actionType == AttendanceRejectionActionType.fullDayAbsent.value) {
      return l10n.attendanceApprovalRejectFullDayAbsent;
    } else if (actionType == AttendanceRejectionActionType.halfDayLeave.value) {
      return l10n.attendanceApprovalRejectHalfDayLeave;
    } else if (actionType == AttendanceRejectionActionType.penalty.value) {
      if (penaltyAmount != null) {
        return l10n.attendanceApprovalActionRejectedPenaltyAmount(penaltyAmount.toString());
      }
      return l10n.attendanceApprovalActionRejectedPenalty;
    } else if (actionType == 4) {
      return l10n.attendanceApprovalRejected;
    }
    return l10n.attendanceApprovalActionUnknown;
  }

  static String formatApprovalActionLabel(BuildContext context, ExistingRequestAction approval) {
    final l10n = context.localizations;
    final companyStatus =
        approval.companyStatus ?? ((approval.status == 2 || approval.status == 3) ? approval.status : 1);

    if (companyStatus == 2) {
      return l10n.attendanceApprovalApproved;
    }
    if (companyStatus == 3) {
      if (approval.rejectionActionType != null) {
        return formatRejectionActionLabel(context, approval.rejectionActionType, approval.penaltyAmount);
      }
      if (approval.actionLabel != null && approval.actionLabel!.isNotEmpty) {
        return translateLegacyApprovalActionLabel(context, approval.actionLabel);
      }
      return l10n.attendanceApprovalRejected;
    }

    if (approval.siteApprovedAt != null || approval.siteStatus == 2) {
      return l10n.attendanceApprovalActionPartiallyApproved;
    }

    // 2 corresponds to Early Check-out type
    if (approval.actionType == 2) {
      return l10n.attendanceApprovalActionPendingEarlyCheckout;
    }
    return l10n.attendanceApprovalActionPendingLateCheckin;
  }

  static String formatDisplayApprovalActionLabel(BuildContext context, ExistingRequestAction input) {
    if (input.rejectionActionType != null ||
        input.companyStatus != null ||
        input.siteStatus != null ||
        input.status == 2 ||
        input.status == 3 ||
        input.siteApprovedAt != null ||
        input.actionType != null) {
      return formatApprovalActionLabel(context, input);
    }

    if (input.actionLabel != null && input.actionLabel!.isNotEmpty) {
      return translateLegacyApprovalActionLabel(context, input.actionLabel);
    }
    return '—';
  }

  static String translateLegacyApprovalActionLabel(BuildContext context, String? actionLabel) {
    if (actionLabel == null || actionLabel.isEmpty) return '—';
    final l10n = context.localizations;

    // Check penalty regex (simplified for flutter, looking for "Rejected + Penalty")
    if (actionLabel.startsWith('Rejected + Penalty ') && actionLabel.length > 19) {
      final amountStr = actionLabel.substring(actionLabel.lastIndexOf(' ') + 1);
      return l10n.attendanceApprovalActionRejectedPenaltyAmount(amountStr);
    }

    switch (actionLabel) {
      case 'Absent':
        return l10n.attendanceApprovalRejectFullDayAbsent;
      case 'Half Day':
        return l10n.attendanceApprovalRejectHalfDayLeave;
      case 'Rejected':
        return l10n.attendanceApprovalRejected;
      case 'Approved':
        return l10n.attendanceApprovalApproved;
      case 'Pending':
        return l10n.attendanceApprovalPending;
      case 'Rejected + Penalty':
        return l10n.attendanceApprovalActionRejectedPenalty;
      case 'Partially Approved':
        return l10n.attendanceApprovalActionPartiallyApproved;
      case 'Pending Early Check-out':
        return l10n.attendanceApprovalActionPendingEarlyCheckout;
      case 'Pending Late Check-in':
        return l10n.attendanceApprovalActionPendingLateCheckin;
      case 'Unknown':
        return l10n.attendanceApprovalActionUnknown;
      case 'Revoked':
        return l10n.approvalActionRevoked;
      case '—':
        return '—';
      default:
        return actionLabel;
    }
  }

  static String formatHistoryActionDisplayLabel(BuildContext context, RequestActionHistoryEntry entry, String which) {
    final l10n = context.localizations;

    if (which == 'previous') {
      if (entry.previousStatus == 2) return l10n.attendanceApprovalApproved;
      if (entry.previousRejectionActionType != null) {
        return formatRejectionActionLabel(context, entry.previousRejectionActionType, entry.previousPenaltyAmount);
      }
      if (entry.previousStatus == 1) return l10n.attendanceApprovalPending;
      if (entry.previousActionLabel != null && entry.previousActionLabel!.isNotEmpty) {
        return translateLegacyApprovalActionLabel(context, entry.previousActionLabel);
      }
      return '—';
    }

    if (isApprovalHistoryRevokeEntry(entry)) return l10n.approvalActionRevoked;
    if (entry.newStatus == 2) return l10n.attendanceApprovalApproved;
    if (entry.newRejectionActionType != null) {
      return formatRejectionActionLabel(context, entry.newRejectionActionType, entry.newPenaltyAmount);
    }
    if (entry.newStatus == 3) return l10n.attendanceApprovalRejected;
    if (entry.newActionLabel != null && entry.newActionLabel!.isNotEmpty) {
      return translateLegacyApprovalActionLabel(context, entry.newActionLabel);
    }
    return '—';
  }

  static String formatHistoryActionTakenLabel(BuildContext context, RequestActionHistoryEntry entry) {
    final previousFromApi = (entry.previousActionLabel != null && entry.previousActionLabel != '—')
        ? translateLegacyApprovalActionLabel(context, entry.previousActionLabel)
        : null;

    final nextFromApi = (entry.newActionLabel != null && entry.newActionLabel!.isNotEmpty)
        ? translateLegacyApprovalActionLabel(context, entry.newActionLabel)
        : null;

    final previous = previousFromApi ?? formatHistoryActionDisplayLabel(context, entry, 'previous');
    final next = nextFromApi ?? formatHistoryActionDisplayLabel(context, entry, 'new');

    if (previous.isNotEmpty && previous != '—' && previous != next) {
      return '$previous → $next';
    }

    return next.isNotEmpty ? next : '—';
  }
}
