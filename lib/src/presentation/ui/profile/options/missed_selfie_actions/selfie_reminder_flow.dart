import 'package:flutter/material.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/missed_selfie_action_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_helpers.dart';
import 'package:security_saas/src/utils/enum.dart';

abstract final class SelfieReminderListType {
  static const sent = 'sent';
  static const responded = 'responded';
  static const missed = 'missed';
  static const resolved = 'resolved';
}

abstract final class SelfieReminderTargetType {
  static const guard = 1;
  static const guardGroup = 2;
  static const site = 3;
  static const sites = 4;
}

abstract final class SelfieReminderReviewDecision {
  static const accepted = 1;
  static const rejected = 2;
}

abstract final class SelfieReminderReviewAction {
  static const absent = 1;
  static const halfDay = 2;
  static const penalty = 3;
}

abstract final class SelfieReminderRequestStatus {
  static const sent = 2;
  static const responded = 3;
  static const missed = 4;
  static const warning = 5;
  static const reasonSubmitted = 6;
  static const resolved = 7;
}

abstract final class SelfieReminderSource {
  static const scheduled = 1;
}

abstract final class SelfieReminderHistoryEventType {
  static const approved = 1;
  static const rejected = 2;
  static const actionUpdated = 3;
  static const superseded = 4;
  static const escalated = 5;
  static const revoked = 6;
}

bool isRevocableSelfieAction(int? action) {
  return action == SelfieReminderReviewAction.absent ||
      action == SelfieReminderReviewAction.halfDay ||
      action == SelfieReminderReviewAction.penalty;
}

bool canRevokeSelfieDayFinal(MissedSelfieActionModel row) {
  if (row.dayFinalRevoked == true) return false;
  if (row.isDayFinalAttendanceAction != true) return false;
  if (row.reviewDecision != SelfieReminderReviewDecision.rejected) return false;
  return isRevocableSelfieAction(row.reviewAction);
}

/// Current stamp, an older rejection replaced by a newer final action, or a revoked one.
DayFinalOwnership? selfieDayFinalOwnership(MissedSelfieActionModel row) {
  if (row.isDayFinalAttendanceAction == true) return DayFinalOwnership.current;
  if (row.reviewDecision != SelfieReminderReviewDecision.rejected) return null;
  if (!isRevocableSelfieAction(row.reviewAction)) return null;
  if (row.dayFinalRevoked == true) return DayFinalOwnership.revoked;
  return DayFinalOwnership.replaced;
}

const selfieReminderActionResolved = 2;

/// Site review timed out or no supervisor was assigned. Matches backend `AttendanceApprovalStatus.ESCALATED`.
const selfieReminderEscalatedStatus = 4;

({int siteStatus, int companyStatus}) selfieReminderActorStatus(MissedSelfieActionModel row) {
  var siteStatus =
      row.siteStatus ??
      ((row.siteReviewedBy ?? '').trim().isNotEmpty
          ? AttendanceApprovalStatus.approved.value
          : AttendanceApprovalStatus.pending.value);
  var companyStatus =
      row.companyStatus ??
      ((row.companyReviewedBy ?? '').trim().isNotEmpty
          ? AttendanceApprovalStatus.approved.value
          : AttendanceApprovalStatus.pending.value);

  if (row.companyStatus == null && row.actionStatus == selfieReminderActionResolved && row.reviewDecision != null) {
    companyStatus = row.reviewDecision == SelfieReminderReviewDecision.rejected
        ? AttendanceApprovalStatus.rejected.value
        : AttendanceApprovalStatus.approved.value;
  }

  return (siteStatus: siteStatus, companyStatus: companyStatus);
}

bool canSendSelfieReminder({required UserType? userType, required List<String> permissions}) {
  if (userType == UserType.company || userType == UserType.siteSupervisor) return true;
  return userType == UserType.companyRole && permissions.contains(RolePermissionEnum.missedSelfieSend.key);
}

bool isSelfieCompanyVisibleSiteStatus(int siteStatus) {
  return siteStatus == AttendanceApprovalStatus.approved.value ||
      siteStatus == AttendanceApprovalStatus.rejected.value ||
      siteStatus == selfieReminderEscalatedStatus;
}

/// Site supervisor recommends while both sides are still pending.
bool canSiteActOnSelfieReminder(MissedSelfieActionModel row) {
  final actor = selfieReminderActorStatus(row);
  return actor.siteStatus == AttendanceApprovalStatus.pending.value &&
      actor.companyStatus == AttendanceApprovalStatus.pending.value;
}

/// Company finalizes only after the site supervisor recommends, or the request escalates.
bool canCompanyActOnSelfieReminder(MissedSelfieActionModel row) {
  final actor = selfieReminderActorStatus(row);
  if (actor.companyStatus != AttendanceApprovalStatus.pending.value) return false;
  // A guard reason goes straight to company review, without waiting for the site supervisor.
  if (row.status == SelfieReminderRequestStatus.reasonSubmitted) return true;
  return isSelfieCompanyVisibleSiteStatus(actor.siteStatus);
}

bool selfieReminderShowsSiteRecommendation(({int siteStatus, int companyStatus}) actor) {
  final siteRecommended =
      actor.siteStatus == AttendanceApprovalStatus.approved.value ||
      actor.siteStatus == AttendanceApprovalStatus.rejected.value;
  return siteRecommended && actor.companyStatus == AttendanceApprovalStatus.pending.value;
}

String selfieReminderActorStatusLabel(AppLocalizations l10n, int status) {
  if (status == selfieReminderEscalatedStatus) return l10n.escalated;
  return switch (AttendanceApprovalStatus.fromValue(status)) {
    AttendanceApprovalStatus.approved => l10n.approved,
    AttendanceApprovalStatus.rejected => l10n.rejected,
    _ => l10n.pending,
  };
}

Color selfieReminderActorStatusColor(int status) {
  if (status == selfieReminderEscalatedStatus) return const Color(0xFF3B82F6);
  return (AttendanceApprovalStatus.fromValue(status) ?? AttendanceApprovalStatus.pending).color;
}

bool canReviewSelfieReminder({
  required MissedSelfieActionModel row,
  required UserType? userType,
  required String listType,
}) {
  if (listType != SelfieReminderListType.missed) {
    return false;
  }
  if (userType == UserType.company || userType == UserType.companyRole) {
    return canCompanyActOnSelfieReminder(row);
  }
  if (userType == UserType.siteSupervisor) {
    return canSiteActOnSelfieReminder(row);
  }
  return false;
}

String selfieReminderErrorMessage(Object error) {
  if (error is InvalidResponseException) {
    final validationErrors = error.errors;
    if (validationErrors != null && validationErrors.isNotEmpty) {
      return validationErrors.values.map((value) => value.toString()).join('\n');
    }
    final message = error.message?.trim();
    if (message != null && message.isNotEmpty) return message;
  }
  if (error is RequestProcessingException) return error.message;
  if (error is ResponseDecryptionException) return error.message;
  return error.toString();
}
