import 'package:common_extensions/common_extensions.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/utils/enum.dart';

class LeaveApprovalActionHelper {
  LeaveApprovalActionHelper._();

  static LeaveRequestStatus? resolveActorStatus(int? actorStatus, LeaveRequestStatus? legacyStatus) {
    if (actorStatus != null) {
      final resolved = LeaveRequestStatus.values.firstWhereOrNull((e) => e.value == actorStatus);
      if (resolved != null) return resolved;
    }

    return switch (legacyStatus) {
      LeaveRequestStatus.pending ||
      LeaveRequestStatus.approved ||
      LeaveRequestStatus.rejected ||
      LeaveRequestStatus.cancelled => legacyStatus,
      _ => null,
    };
  }

  static LeaveRequestStatus? siteStatusOf(LeaveResponseData leave) {
    return resolveActorStatus(leave.siteStatus?.value, leave.status);
  }

  static LeaveRequestStatus? companyStatusOf(LeaveResponseData leave) {
    return resolveActorStatus(leave.companyStatus?.value, leave.status);
  }

  static bool _isLocked(LeaveResponseData leave) {
    return leave.isSalaryReleased == true ||
        leave.isPolicyChanged == true ||
        leave.isCancelled == true ||
        leave.status == LeaveRequestStatus.cancelled ||
        leave.status == LeaveRequestStatus.rejected;
  }

  /// Edit is allowed while company status is pending or approved.
  /// Hidden for rejected / cancelled / salary-released / policy-changed.
  static bool canEdit(LeaveResponseData leave) {
    if (_isLocked(leave)) return false;

    final companyStatus = companyStatusOf(leave);
    if (companyStatus == LeaveRequestStatus.rejected) return false;

    return companyStatus == LeaveRequestStatus.pending || companyStatus == LeaveRequestStatus.approved;
  }

  static bool isActionable({required LeaveResponseData leave, required UserType? userType}) {
    if (_isLocked(leave)) return false;

    final siteStatus = siteStatusOf(leave);
    final companyStatus = companyStatusOf(leave);

    if (userType == UserType.company ||
        userType == UserType.companyRole ||
        userType == UserType.admin ||
        userType == UserType.subAdmin) {
      return companyStatus == LeaveRequestStatus.pending;
    }

    if (userType == UserType.siteSupervisor) {
      return siteStatus == LeaveRequestStatus.pending && companyStatus == LeaveRequestStatus.pending;
    }

    return false;
  }

  /// Same window as the web: every leave date is on or after the first day of the previous month.
  static bool isWithinCancellationWindow(LeaveResponseData leave, String timezone) {
    final dates = leave.leaveDate;
    if (dates == null || dates.isEmpty) return false;

    final now = getTimezoneCurrentDate(timezone);
    final minDay = DateTime(now.year, now.month - 1, 1);

    for (final entry in dates) {
      final parsed = DateTime.tryParse(entry.date ?? '');
      if (parsed == null) return false;
      final local = parsed.toCompanyTimeZone(timezone);
      final day = DateTime(local.year, local.month, local.day);
      if (day.isBefore(minDay)) return false;
    }
    return true;
  }

  /// Company can cancel an approved leave inside the cancellation window.
  /// A company role also needs leave list and leave update permission.
  static bool canCancel({
    required LeaveResponseData leave,
    required UserType? userType,
    required List<String> permissions,
    required String timezone,
  }) {
    if (leave.isCancelled == true || leave.status == LeaveRequestStatus.cancelled) return false;
    if (leave.isPolicyChanged == true) return false;

    final companyStatus = companyStatusOf(leave);
    if (companyStatus != LeaveRequestStatus.approved) return false;
    if (!isWithinCancellationWindow(leave, timezone)) return false;

    if (userType == UserType.company || userType == UserType.admin || userType == UserType.subAdmin) {
      return true;
    }

    if (userType == UserType.companyRole) {
      return permissions.contains(RolePermissionEnum.leaveList.key) &&
          permissions.contains(RolePermissionEnum.leaveUpdate.key);
    }

    return false;
  }

  /// Earliest leave calendar day in the company timezone.
  static DateTime? leaveStartDay(LeaveResponseData leave, String timezone) {
    final dates = leave.leaveDate;
    if (dates == null || dates.isEmpty) return null;

    DateTime? earliest;
    for (final entry in dates) {
      final parsed = DateTime.tryParse(entry.date ?? '');
      if (parsed == null) continue;
      final local = parsed.toCompanyTimeZone(timezone);
      final day = DateTime(local.year, local.month, local.day);
      if (earliest == null || day.isBefore(earliest)) earliest = day;
    }
    return earliest;
  }

  static bool _isOpenEmployeeLeave(LeaveResponseData leave) {
    return leave.status == LeaveRequestStatus.pending || leave.status == LeaveRequestStatus.approved;
  }

  static bool _isBeforeLeaveStart(LeaveResponseData leave, String timezone) {
    final start = leaveStartDay(leave, timezone);
    if (start == null) return false;
    final now = getTimezoneCurrentDate(timezone);
    final today = DateTime(now.year, now.month, now.day);
    return today.isBefore(start);
  }

  /// Cancel keeps overall status as cancelled, but rewrites site and company status to rejected.
  static bool isLeaveCancelled(LeaveResponseData leave) {
    return leave.isCancelled == true || leave.status == LeaveRequestStatus.cancelled;
  }

  /// Employee cancelled before site or company recorded an approval action.
  /// Cancel rewrites both actor statuses to rejected, so this is shown as Cancelled only.
  static bool isEmployeeCancelledBeforeAction(LeaveResponseData leave) {
    final cancelled = isLeaveCancelled(leave);
    if (!cancelled) return false;

    final siteActed = _hasUser(leave.siteActionBy) ||
        _hasText(leave.siteActionAt) ||
        _hasText(leave.siteRejectionReason);
    final companyActed = _hasUser(leave.companyActionBy) ||
        _hasUser(leave.approvedBy) ||
        _hasText(leave.companyActionAt) ||
        _hasText(leave.approvedAt) ||
        _hasText(leave.companyRejectionReason) ||
        _hasText(leave.rejectionReason);
    return !siteActed && !companyActed;
  }

  static bool _hasText(String? value) => value != null && value.trim().isNotEmpty;

  /// The leave list sends `approvedBy: {}` when nobody approved, which still parses as an object.
  static bool _hasUser(CommonUserData? user) => user != null && (_hasText(user.id) || _hasText(user.name));

  /// Employee cancel is visible only before the leave start date.
  static bool canEmployeeCancel(LeaveResponseData leave, String timezone) {
    return _isOpenEmployeeLeave(leave) && _isBeforeLeaveStart(leave, timezone);
  }

  /// Site supervisor leave skips site approval, so edit stays open while the company is pending.
  static bool canOwnSiteSupervisorEdit(LeaveResponseData leave, String timezone) {
    if (_isLocked(leave)) return false;
    return companyStatusOf(leave) == LeaveRequestStatus.pending && _isBeforeLeaveStart(leave, timezone);
  }

  /// Employee edit is visible only before the leave start date, and only while
  /// both site and company approval are still pending.
  static bool canEmployeeEdit(LeaveResponseData leave, String timezone) {
    final bothPending =
        siteStatusOf(leave) == LeaveRequestStatus.pending && companyStatusOf(leave) == LeaveRequestStatus.pending;
    return bothPending && _isBeforeLeaveStart(leave, timezone);
  }
}
