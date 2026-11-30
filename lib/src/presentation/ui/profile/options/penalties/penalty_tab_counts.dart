import 'package:security_saas/src/data/repository/attendance_approval_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/penalty_repository.dart';
import 'package:security_saas/src/utils/enum.dart';

/// Counts for one workforce group on the Penalties page.
class PenaltyTabCounts {
  const PenaltyTabCounts({
    this.penalties = 0,
    this.selfie = 0,
    this.attendance = 0,
    this.manual = 0,
  });

  final int penalties;
  final int selfie;
  final int attendance;
  final int manual;

  int get total => penalties + selfie + attendance + manual;

  static const empty = PenaltyTabCounts();
}

/// Employee and site-supervisor groups, plus a single unscoped group when workforce tabs are hidden.
class PenaltyWorkforceCounts {
  const PenaltyWorkforceCounts({
    this.employee = PenaltyTabCounts.empty,
    this.siteSupervisor = PenaltyTabCounts.empty,
    this.current = PenaltyTabCounts.empty,
  });

  final PenaltyTabCounts employee;
  final PenaltyTabCounts siteSupervisor;
  final PenaltyTabCounts current;

  static const empty = PenaltyWorkforceCounts();
}

/// Same badge sources as the web Penalties page.
///
/// Workforce tabs need both groups at once. Module tabs (Selfie, Attendance,
/// Manual) are payroll review only — pass [includeModuleCounts] false on the
/// standalone penalties page so those badges stay penalty counts.
/// Selfie is employees only. Badges count pending actions only: penalties
/// waiting for approve or reject, selfie reviews still open, company-pending
/// attendance approvals, and pending manual entries. Approved and applied rows
/// stay in the payroll lists so they can be revoked, but they are not counted.
class PenaltyTabCountLoader {
  const PenaltyTabCountLoader({
    required PenaltyRepository penaltyRepository,
    required AttendanceApprovalRepository attendanceRepository,
    required GuardRepository guardRepository,
  }) : _penaltyRepository = penaltyRepository,
       _attendanceRepository = attendanceRepository,
       _guardRepository = guardRepository;

  final PenaltyRepository _penaltyRepository;
  final AttendanceApprovalRepository _attendanceRepository;
  final GuardRepository _guardRepository;

  static const _pendingAttendanceStatus = 1;
  static const _pendingManualStatus = 1;
  static const _pendingSelfieListType = 'missed';

  Future<PenaltyWorkforceCounts> load({
    required bool fetchBothWorkforceCounts,
    required bool showCompanyReviewPendingCounts,
    required bool canViewAttendance,
    required bool revocableOnly,
    required bool includeSelfieForCurrent,
    bool includeModuleCounts = true,
    int? workforceAssigneeUserType,
    String? fromDate,
    String? toDate,
  }) async {
    if (fetchBothWorkforceCounts) {
      final groups = await Future.wait([
        _loadCounts(
          assigneeUserType: UserType.guard.value,
          includeSelfie: includeModuleCounts,
          includeModuleCounts: includeModuleCounts,
          showCompanyReviewPendingCounts: showCompanyReviewPendingCounts,
          canViewAttendance: canViewAttendance,
          revocableOnly: revocableOnly,
          fromDate: fromDate,
          toDate: toDate,
        ),
        _loadCounts(
          assigneeUserType: UserType.siteSupervisor.value,
          includeSelfie: false,
          includeModuleCounts: includeModuleCounts,
          showCompanyReviewPendingCounts: showCompanyReviewPendingCounts,
          canViewAttendance: canViewAttendance,
          revocableOnly: revocableOnly,
          fromDate: fromDate,
          toDate: toDate,
        ),
      ]);
      return PenaltyWorkforceCounts(employee: groups[0], siteSupervisor: groups[1]);
    }

    final current = await _loadCounts(
      assigneeUserType: workforceAssigneeUserType,
      includeSelfie: includeModuleCounts && includeSelfieForCurrent,
      includeModuleCounts: includeModuleCounts,
      showCompanyReviewPendingCounts: showCompanyReviewPendingCounts,
      canViewAttendance: canViewAttendance,
      revocableOnly: revocableOnly,
      fromDate: fromDate,
      toDate: toDate,
    );
    return PenaltyWorkforceCounts(current: current);
  }

  Future<PenaltyTabCounts> _loadCounts({
    required int? assigneeUserType,
    required bool includeSelfie,
    required bool includeModuleCounts,
    required bool showCompanyReviewPendingCounts,
    required bool canViewAttendance,
    required bool revocableOnly,
    String? fromDate,
    String? toDate,
  }) async {
    final results = await Future.wait<int>([
      showCompanyReviewPendingCounts
          ? _countOrZero(
              _penaltyRepository.getPenaltyCount(
                statuses: 'PENDING',
                source: 'standard',
                fromDate: fromDate,
                toDate: toDate,
                assigneeUserType: assigneeUserType,
              ),
            )
          : Future.value(0),
      includeModuleCounts && showCompanyReviewPendingCounts && includeSelfie
          ? _countOrZero(
              _guardRepository
                  .getMissedSelfieReminderPage(
                    fromDate: fromDate,
                    toDate: toDate,
                    listType: _pendingSelfieListType,
                    assigneeUserType: assigneeUserType,
                  )
                  .then((page) => page.total),
            )
          : Future.value(0),
      includeModuleCounts && canViewAttendance
          ? _countOrZero(
              _attendanceRepository.getApprovalCount(
                status: _pendingAttendanceStatus,
                // Payroll omits hasPenalty so company-pending rows are counted.
                hasPenalty: revocableOnly ? null : true,
                fromDate: fromDate,
                toDate: toDate,
                assigneeUserType: assigneeUserType,
              ),
            )
          : Future.value(0),
      includeModuleCounts && showCompanyReviewPendingCounts && canViewAttendance
          ? _countOrZero(
              _attendanceRepository.getManualEntryCount(
                status: _pendingManualStatus,
                hasPenalty: true,
                fromDate: fromDate,
                toDate: toDate,
                assigneeUserType: assigneeUserType,
              ),
            )
          : Future.value(0),
    ]);

    return PenaltyTabCounts(
      penalties: results[0],
      selfie: results[1],
      attendance: results[2],
      manual: results[3],
    );
  }

  Future<int> _countOrZero(Future<int> request) async {
    try {
      return await request;
    } catch (_) {
      return 0;
    }
  }
}
