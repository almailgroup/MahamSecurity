import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/base/base_entity.dart';

part 'attendance_approval_model.g.dart';

@JsonSerializable(includeIfNull: false)
base class AttendanceApprovalModel extends BaseEntity {
  const AttendanceApprovalModel({
    required super.id,
    this.attendanceId,
    this.guardId,
    this.siteId,
    this.schedulingId,
    this.type,
    this.scheduledTime,
    this.actualTime,
    this.graceMinutes,
    this.minutesDeviation,
    this.siteApprovedBy,
    this.siteApprovedAt,
    this.companyApprovedBy,
    this.companyApprovedAt,
    this.rejectedBy,
    this.rejectionReason,
    this.rejectionActionType,
    this.penaltyAmount,
    this.shiftRejectionId,
    this.rejectedAt,
    this.createdAt,
    this.effectiveStatus,
    this.guard,
    this.status,
    this.siteStatus,
    this.companyStatus,
    this.sameShiftRequestSequence,
    this.isManualEntry,
    this.isRepeatCheckIn,
    this.isRepeatCheckOut,
    this.canSiteUpdate,
    this.shiftContext,
    this.requestActionHistory,
    this.shiftActionHistoryByRequest,
    this.actionType,
    this.checkInTime,
    this.checkOutTime,
    this.appliedActionType,
    this.appliedCheckInTime,
    this.appliedCheckOutTime,
    this.appliedPenaltyAmount,
    this.reason,
    this.source,
    this.requestedBy,
    this.requestedByUserType,
    this.appliedBy,
    this.appliedAt,
    this.date,
    this.shift,
    this.targetAttendance,
    this.site,
    this.penaltyRevoked,
    this.penaltyRevokeReason,
    this.revokeReason,
    this.isDayFinalAttendanceAction,
    this.hasPreviousDayFinalAction,
    this.previousDayFinalActionLabel,
    this.previousDayFinalRejectionActionType,
    this.previousDayFinalPenaltyAmount,
  });

  final AttendanceApprovalSite? site;

  final String? attendanceId;
  final String? guardId;
  final String? siteId;
  final String? schedulingId;

  /// 1 = Check-in, 2 = Check-out
  final int? type;
  final DateTime? scheduledTime;
  final DateTime? actualTime;
  final int? graceMinutes;
  final int? minutesDeviation;
  final String? siteApprovedBy;
  final DateTime? siteApprovedAt;
  final String? companyApprovedBy;
  final DateTime? companyApprovedAt;
  final String? rejectedBy;
  final String? rejectionReason;
  final int? rejectionActionType;
  final num? penaltyAmount;
  final String? shiftRejectionId;
  final DateTime? rejectedAt;
  final DateTime? createdAt;
  final int? effectiveStatus;
  final AttendanceApprovalGuard? guard;
  final int? status;
  final int? siteStatus;
  final int? companyStatus;
  final int? sameShiftRequestSequence;
  final bool? isManualEntry;
  final bool? isRepeatCheckIn;
  final bool? isRepeatCheckOut;
  final bool? canSiteUpdate;
  final ShiftContext? shiftContext;
  final List<RequestActionHistoryEntry>? requestActionHistory;
  final List<ShiftActionHistoryByRequest>? shiftActionHistoryByRequest;
  
  // Manual Entry Specific Fields
  final int? actionType;
  final String? checkInTime;
  final String? checkOutTime;
  final int? appliedActionType;
  final String? appliedCheckInTime;
  final String? appliedCheckOutTime;
  final num? appliedPenaltyAmount;
  final String? reason;
  final int? source;
  final String? requestedBy;
  final int? requestedByUserType;
  final String? appliedBy;
  final DateTime? appliedAt;
  final String? date;
  final ManualEntryShift? shift;
  final ManualEntryTargetAttendance? targetAttendance;
  final bool? penaltyRevoked;
  final String? penaltyRevokeReason;
  final String? revokeReason;

  /// True when this request owns the day's current final attendance action.
  final bool? isDayFinalAttendanceAction;

  /// Present on day-final rows. Revoke offers "keep previous" only when this is true.
  final bool? hasPreviousDayFinalAction;
  final String? previousDayFinalActionLabel;
  final int? previousDayFinalRejectionActionType;
  final num? previousDayFinalPenaltyAmount;

  factory AttendanceApprovalModel.fromJson(Map<String, dynamic> json) =>
      _$AttendanceApprovalModelFromJson(json);

  Map<String, dynamic> toJson() => _$AttendanceApprovalModelToJson(this);

  AttendanceApprovalModel copyWith({
    String? attendanceId,
    String? guardId,
    String? siteId,
    String? schedulingId,
    int? type,
    DateTime? scheduledTime,
    DateTime? actualTime,
    int? graceMinutes,
    int? minutesDeviation,
    String? siteApprovedBy,
    DateTime? siteApprovedAt,
    String? companyApprovedBy,
    DateTime? companyApprovedAt,
    String? rejectedBy,
    String? rejectionReason,
    int? rejectionActionType,
    num? penaltyAmount,
    String? shiftRejectionId,
    DateTime? rejectedAt,
    DateTime? createdAt,
    int? effectiveStatus,
    AttendanceApprovalGuard? guard,
    int? status,
    int? siteStatus,
    int? companyStatus,
    int? sameShiftRequestSequence,
    bool? isManualEntry,
    bool? isRepeatCheckIn,
    bool? isRepeatCheckOut,
    bool? canSiteUpdate,
    ShiftContext? shiftContext,
    List<RequestActionHistoryEntry>? requestActionHistory,
    List<ShiftActionHistoryByRequest>? shiftActionHistoryByRequest,
    int? actionType,
    String? checkInTime,
    String? checkOutTime,
    int? appliedActionType,
    String? appliedCheckInTime,
    String? appliedCheckOutTime,
    num? appliedPenaltyAmount,
    String? reason,
    int? source,
    String? requestedBy,
    int? requestedByUserType,
    String? appliedBy,
    DateTime? appliedAt,
    String? date,
    ManualEntryShift? shift,
    ManualEntryTargetAttendance? targetAttendance,
    AttendanceApprovalSite? site,
    bool? penaltyRevoked,
    String? penaltyRevokeReason,
    String? revokeReason,
    bool? isDayFinalAttendanceAction,
    bool? hasPreviousDayFinalAction,
    String? previousDayFinalActionLabel,
    int? previousDayFinalRejectionActionType,
    num? previousDayFinalPenaltyAmount,
  }) {
    return AttendanceApprovalModel(
      id: id,
      attendanceId: attendanceId ?? this.attendanceId,
      guardId: guardId ?? this.guardId,
      siteId: siteId ?? this.siteId,
      schedulingId: schedulingId ?? this.schedulingId,
      type: type ?? this.type,
      scheduledTime: scheduledTime ?? this.scheduledTime,
      actualTime: actualTime ?? this.actualTime,
      graceMinutes: graceMinutes ?? this.graceMinutes,
      minutesDeviation: minutesDeviation ?? this.minutesDeviation,
      siteApprovedBy: siteApprovedBy ?? this.siteApprovedBy,
      siteApprovedAt: siteApprovedAt ?? this.siteApprovedAt,
      companyApprovedBy: companyApprovedBy ?? this.companyApprovedBy,
      companyApprovedAt: companyApprovedAt ?? this.companyApprovedAt,
      rejectedBy: rejectedBy ?? this.rejectedBy,
      rejectionReason: rejectionReason ?? this.rejectionReason,
      rejectionActionType: rejectionActionType ?? this.rejectionActionType,
      penaltyAmount: penaltyAmount ?? this.penaltyAmount,
      shiftRejectionId: shiftRejectionId ?? this.shiftRejectionId,
      rejectedAt: rejectedAt ?? this.rejectedAt,
      createdAt: createdAt ?? this.createdAt,
      effectiveStatus: effectiveStatus ?? this.effectiveStatus,
      guard: guard ?? this.guard,
      status: status ?? this.status,
      siteStatus: siteStatus ?? this.siteStatus,
      companyStatus: companyStatus ?? this.companyStatus,
      sameShiftRequestSequence: sameShiftRequestSequence ?? this.sameShiftRequestSequence,
      isManualEntry: isManualEntry ?? this.isManualEntry,
      isRepeatCheckIn: isRepeatCheckIn ?? this.isRepeatCheckIn,
      isRepeatCheckOut: isRepeatCheckOut ?? this.isRepeatCheckOut,
      canSiteUpdate: canSiteUpdate ?? this.canSiteUpdate,
      shiftContext: shiftContext ?? this.shiftContext,
      requestActionHistory: requestActionHistory ?? this.requestActionHistory,
      shiftActionHistoryByRequest: shiftActionHistoryByRequest ?? this.shiftActionHistoryByRequest,
      actionType: actionType ?? this.actionType,
      checkInTime: checkInTime ?? this.checkInTime,
      checkOutTime: checkOutTime ?? this.checkOutTime,
      appliedActionType: appliedActionType ?? this.appliedActionType,
      appliedCheckInTime: appliedCheckInTime ?? this.appliedCheckInTime,
      appliedCheckOutTime: appliedCheckOutTime ?? this.appliedCheckOutTime,
      appliedPenaltyAmount: appliedPenaltyAmount ?? this.appliedPenaltyAmount,
      reason: reason ?? this.reason,
      source: source ?? this.source,
      requestedBy: requestedBy ?? this.requestedBy,
      requestedByUserType: requestedByUserType ?? this.requestedByUserType,
      appliedBy: appliedBy ?? this.appliedBy,
      appliedAt: appliedAt ?? this.appliedAt,
      date: date ?? this.date,
      shift: shift ?? this.shift,
      targetAttendance: targetAttendance ?? this.targetAttendance,
      site: site ?? this.site,
      penaltyRevoked: penaltyRevoked ?? this.penaltyRevoked,
      penaltyRevokeReason: penaltyRevokeReason ?? this.penaltyRevokeReason,
      revokeReason: revokeReason ?? this.revokeReason,
      isDayFinalAttendanceAction: isDayFinalAttendanceAction ?? this.isDayFinalAttendanceAction,
      hasPreviousDayFinalAction: hasPreviousDayFinalAction ?? this.hasPreviousDayFinalAction,
      previousDayFinalActionLabel: previousDayFinalActionLabel ?? this.previousDayFinalActionLabel,
      previousDayFinalRejectionActionType:
          previousDayFinalRejectionActionType ?? this.previousDayFinalRejectionActionType,
      previousDayFinalPenaltyAmount: previousDayFinalPenaltyAmount ?? this.previousDayFinalPenaltyAmount,
    );
  }

  @override
  List<Object?> get props => [
        id,
        attendanceId,
        guardId,
        siteId,
        schedulingId,
        type,
        scheduledTime,
        actualTime,
        graceMinutes,
        minutesDeviation,
        siteApprovedBy,
        siteApprovedAt,
        companyApprovedBy,
        companyApprovedAt,
        rejectedBy,
        rejectionReason,
        rejectionActionType,
        penaltyAmount,
        shiftRejectionId,
        rejectedAt,
        createdAt,
        effectiveStatus,
        guard,
        status,
        siteStatus,
        companyStatus,
        sameShiftRequestSequence,
        isManualEntry,
        isRepeatCheckIn,
        isRepeatCheckOut,
        canSiteUpdate,
        shiftContext,
        requestActionHistory,
        shiftActionHistoryByRequest,
        appliedActionType,
        appliedCheckInTime,
        appliedCheckOutTime,
        appliedPenaltyAmount,
        penaltyRevoked,
        penaltyRevokeReason,
        revokeReason,
        isDayFinalAttendanceAction,
        hasPreviousDayFinalAction,
        previousDayFinalActionLabel,
        previousDayFinalRejectionActionType,
        previousDayFinalPenaltyAmount,
      ];
  // ----------------------------------------------------------------------
  // Custom Getters for Manual Entry Fallbacks
  // ----------------------------------------------------------------------

  DateTime? get displayScheduledTime {
    if (scheduledTime != null) return scheduledTime;
    if (targetAttendance?.checkIn != null) return DateTime.tryParse(targetAttendance!.checkIn!);
    if (date != null) return DateTime.tryParse(date!);
    return null;
  }

  DateTime? get displayActualTime {
    if (actualTime != null) return actualTime;
    if (date != null && checkInTime != null) {
      final dt = DateTime.tryParse(date!);
      if (dt != null) {
        final parts = checkInTime!.split(':');
        if (parts.length >= 2) {
          return DateTime(dt.year, dt.month, dt.day, int.parse(parts[0]), int.parse(parts[1]));
        }
      }
    }
    return null;
  }

  int? get effectiveActionType {
    if (status == 2 && appliedActionType != null) {
      return appliedActionType;
    }
    return actionType ?? appliedActionType;
  }

  num? get effectivePenaltyAmount {
    if (status == 2 && appliedActionType != null) {
      return appliedPenaltyAmount;
    }
    return penaltyAmount ?? appliedPenaltyAmount;
  }

  String get manualEntryActionLabel {
    final type = effectiveActionType;
    if (type == null) return 'Check-in / Check-out';
    switch (type) {
      case 1:
        final penalty = effectivePenaltyAmount;
        if (penalty != null) {
          return 'Deduct penalty from salary (KWD $penalty)';
        }
        return 'Deduct penalty from salary';
      case 2:
        return 'Half day';
      case 3:
        return 'Absent';
      case 4:
        return 'Delete attendance';
      case 5:
        return 'Attendance edited';
      default:
        return 'Check-in / Check-out';
    }
  }

  bool get hasDifferentCompanyAction {
    if (status != 2 || appliedActionType == null) return false;
    final siteAction = actionType ?? 5;
    return appliedActionType != siteAction;
  }

  String get siteRequestedActionLabel {
    return _formatActionLabel(actionType, penaltyAmount);
  }

  String get detailedSiteRequestedActionLabel {
    final baseLabel = siteRequestedActionLabel;
    final sessionTime = manualEntrySessionTimeString;
    if (sessionTime.isNotEmpty) {
      return '$baseLabel · $sessionTime';
    }
    return baseLabel;
  }

  String get companyAppliedActionLabel {
    return _formatActionLabel(appliedActionType, appliedPenaltyAmount);
  }

  String get detailedCompanyAppliedActionLabel {
    final baseLabel = companyAppliedActionLabel;
    if (appliedActionType == 3) {
      return baseLabel;
    }
    final sessionTime = manualEntrySessionTimeString;
    if (sessionTime.isNotEmpty) {
      return '$baseLabel · $sessionTime';
    }
    return baseLabel;
  }

  static String _formatActionLabel(int? type, num? penalty) {
    if (type == null) return 'Check-in / Check-out';
    switch (type) {
      case 1:
        if (penalty != null) {
          return 'Deduct penalty from salary (KWD $penalty)';
        }
        return 'Deduct penalty from salary';
      case 2:
        return 'Half day';
      case 3:
        return 'Absent';
      case 4:
        return 'Delete attendance';
      case 5:
        return 'Attendance edited';
      default:
        return 'Check-in / Check-out';
    }
  }

  String get manualEntrySessionTimeString {
    final type = effectiveActionType;
    if (type == 3) return '';
    if (checkInTime != null && checkOutTime != null) {
      return '$checkInTime - $checkOutTime';
    } else if (checkInTime != null) {
      return checkInTime!;
    } else if (checkOutTime != null) {
      return checkOutTime!;
    }
    return '';
  }

  String get detailedManualEntryActionLabel {
    final baseLabel = manualEntryActionLabel;
    final sessionTime = manualEntrySessionTimeString;
    if (sessionTime.isNotEmpty) {
      return '$baseLabel · $sessionTime';
    }
    return baseLabel;
  }

  String get manualEntryShiftString {
    if (shift == null) return '—';
    final name = shift!.shiftName ?? '';
    final start = shift!.startTime ?? '';
    final end = shift!.endTime ?? '';
    return '$name ($start - $end)'.trim();
  }
}

@JsonSerializable(includeIfNull: false)
class AttendanceApprovalGuard extends Equatable {
  const AttendanceApprovalGuard({
    this.name,
    this.email,
    this.profileImage,
  });

  final String? name;
  final String? email;
  final String? profileImage;

  factory AttendanceApprovalGuard.fromJson(Map<String, dynamic> json) =>
      _$AttendanceApprovalGuardFromJson(json);

  Map<String, dynamic> toJson() => _$AttendanceApprovalGuardToJson(this);

  @override
  List<Object?> get props => [name, email, profileImage];
}

class AttendanceApprovalSite extends Equatable {
  const AttendanceApprovalSite({
    this.name,
  });

  final String? name;

  factory AttendanceApprovalSite.fromJson(Map<String, dynamic> json) =>
      AttendanceApprovalSite(
        name: json['name'] as String?,
      );

  Map<String, dynamic> toJson() => {
        if (name != null) 'name': name,
      };

  @override
  List<Object?> get props => [name];
}

@JsonSerializable(includeIfNull: false)
class ShiftContext extends Equatable {
  const ShiftContext({
    this.guardId,
    this.guardName,
    this.siteName,
    this.shiftDate,
    this.shiftName,
    this.schedulingId,
    this.existingRequestActions,
    this.displayableExistingActions,
    this.dayRequests,
    this.warningMessageKey,
  });

  final String? guardId;
  final String? guardName;
  final String? siteName;
  final DateTime? shiftDate;
  final String? shiftName;
  final String? schedulingId;
  final List<ExistingRequestAction>? existingRequestActions;
  final List<ExistingRequestAction>? displayableExistingActions;
  final List<ExistingRequestAction>? dayRequests;
  final String? warningMessageKey;

  factory ShiftContext.fromJson(Map<String, dynamic> json) => _$ShiftContextFromJson(json);

  Map<String, dynamic> toJson() => _$ShiftContextToJson(this);

  @override
  List<Object?> get props => [
        guardId,
        guardName,
        shiftDate,
        shiftName,
        schedulingId,
        existingRequestActions,
        displayableExistingActions,
        dayRequests,
        warningMessageKey,
      ];
}

@JsonSerializable(includeIfNull: false)
class ExistingRequestAction extends Equatable {
  const ExistingRequestAction({
    this.approvalRequestId,
    this.requestLabel,
    this.requestNumber,
    this.actionLabel,
    this.performedByName,
    this.performedAt,
    this.status,
    this.actionType,
    this.rejectionActionType,
    this.penaltyAmount,
    this.checkInTime,
    this.checkOutTime,
    this.siteApprovedAt,
    this.companyApprovedAt,
    this.scheduledTime,
    this.actualTime,
    this.performedByUserType,
    this.companyStatus,
    this.siteStatus,
    this.type,
    this.requestId,
    this.manualEntryRequestId,
    this.createdAt,
  });

  final String? requestId;
  final String? manualEntryRequestId;
  final DateTime? createdAt;
  final String? approvalRequestId;
  
  String? get resolvedRequestId => approvalRequestId ?? manualEntryRequestId ?? requestId;

  final String? requestLabel;
  final int? requestNumber;
  final String? actionLabel;
  final String? performedByName;
  final DateTime? performedAt;
  final int? status;
  final int? actionType;
  final int? rejectionActionType;
  final num? penaltyAmount;
  final String? checkInTime;
  final String? checkOutTime;
  final DateTime? siteApprovedAt;
  final DateTime? companyApprovedAt;
  final DateTime? scheduledTime;
  final DateTime? actualTime;
  final int? performedByUserType;
  final int? companyStatus;
  final int? siteStatus;

  /// 1 = late check-in, 2 = early check-out, 3 = missed selfie.
  final int? type;

  factory ExistingRequestAction.fromJson(Map<String, dynamic> json) =>
      _$ExistingRequestActionFromJson(json);

  Map<String, dynamic> toJson() => _$ExistingRequestActionToJson(this);

  String get manualEntryActionLabel {
    if (actionType == null) return '—';
    switch (actionType) {
      case 1:
        return 'Penalty Deduction';
      case 2:
        return 'Half day';
      case 3:
        return 'Absent';
      case 4:
        return 'Delete attendance';
      case 5:
        return 'Attendance edited';
      default:
        return 'Check-in / Check-out';
    }
  }

  @override
  List<Object?> get props => [
        approvalRequestId,
        requestLabel,
        requestNumber,
        actionLabel,
        performedByName,
        performedAt,
        status,
        actionType,
        rejectionActionType,
        penaltyAmount,
        checkInTime,
        checkOutTime,
        siteApprovedAt,
        companyApprovedAt,
        scheduledTime,
        actualTime,
        performedByUserType,
        companyStatus,
        siteStatus,
        type,
        requestId,
        manualEntryRequestId,
        createdAt,
      ];
}

@JsonSerializable(includeIfNull: false)
class RequestActionHistoryEntry extends Equatable {
  const RequestActionHistoryEntry({
    required this.id,
    this.approvalRequestId,
    this.eventType,
    this.previousStatus,
    this.newStatus,
    this.previousActionLabel,
    this.newActionLabel,
    this.previousRejectionActionType,
    this.newRejectionActionType,
    this.previousPenaltyAmount,
    this.newPenaltyAmount,
    this.remark,
    this.performedByName,
    this.performedAt,
    this.requestLabel,
    this.requestType,
    this.requestOrder,
    this.performedByUserType,
    this.supersededByRequestNumber,
    this.supersededByRequestLabel,
  });

  @JsonKey(name: '_id')
  final String id;
  final String? approvalRequestId;
  final int? eventType;
  final int? previousStatus;
  final int? newStatus;
  final String? previousActionLabel;
  final String? newActionLabel;
  final int? previousRejectionActionType;
  final int? newRejectionActionType;
  final num? previousPenaltyAmount;
  final num? newPenaltyAmount;
  final String? remark;
  final String? performedByName;
  final DateTime? performedAt;
  final String? requestLabel;
  final int? requestType;
  final int? requestOrder;
  final int? performedByUserType;
  final int? supersededByRequestNumber;
  final String? supersededByRequestLabel;

  factory RequestActionHistoryEntry.fromJson(Map<String, dynamic> json) =>
      _$RequestActionHistoryEntryFromJson(json);

  Map<String, dynamic> toJson() => _$RequestActionHistoryEntryToJson(this);

  @override
  List<Object?> get props => [
        id,
        approvalRequestId,
        eventType,
        previousStatus,
        newStatus,
        previousActionLabel,
        newActionLabel,
        previousRejectionActionType,
        newRejectionActionType,
        previousPenaltyAmount,
        newPenaltyAmount,
        remark,
        performedByName,
        performedAt,
        requestLabel,
        requestType,
        requestOrder,
        performedByUserType,
        supersededByRequestNumber,
        supersededByRequestLabel,
      ];
}

@JsonSerializable(includeIfNull: false)
class ShiftActionHistoryByRequest extends Equatable {
  const ShiftActionHistoryByRequest({
    this.approvalRequestId,
    this.manualEntryRequestId,
    this.requestLabel,
    this.requestNumber,
    this.requestType,
    this.actionType,
    this.status,
    this.displayStatus,
    this.entries,
    this.supersededByRequestId,
    this.supersededByRequestNumber,
    this.supersededByRequestLabel,
  });

  final String? approvalRequestId;
  final String? manualEntryRequestId;
  final String? requestLabel;
  final int? requestNumber;
  final int? requestType;
  final int? actionType;
  final int? status;
  final int? displayStatus;
  final List<RequestActionHistoryEntry>? entries;
  final String? supersededByRequestId;
  final int? supersededByRequestNumber;
  final String? supersededByRequestLabel;

  factory ShiftActionHistoryByRequest.fromJson(Map<String, dynamic> json) =>
      _$ShiftActionHistoryByRequestFromJson(json);

  Map<String, dynamic> toJson() => _$ShiftActionHistoryByRequestToJson(this);

  String get manualEntryActionLabel {
    if (actionType == null) return '—';
    switch (actionType) {
      case 1:
        return 'Penalty Deduction';
      case 2:
        return 'Half day';
      case 3:
        return 'Absent';
      case 4:
        return 'Delete attendance';
      case 5:
        return 'Attendance edited';
      default:
        return 'Check-in / Check-out';
    }
  }

  @override
  List<Object?> get props => [
        approvalRequestId,
        manualEntryRequestId,
        requestLabel,
        requestNumber,
        requestType,
        actionType,
        status,
        displayStatus,
        entries,
        supersededByRequestId,
        supersededByRequestNumber,
        supersededByRequestLabel,
      ];
}

@JsonSerializable(includeIfNull: false)
class ManualEntryShift extends Equatable {
  const ManualEntryShift({
    this.shiftName,
    this.startTime,
    this.endTime,
  });

  final String? shiftName;
  final String? startTime;
  final String? endTime;

  factory ManualEntryShift.fromJson(Map<String, dynamic> json) =>
      _$ManualEntryShiftFromJson(json);

  Map<String, dynamic> toJson() => _$ManualEntryShiftToJson(this);

  @override
  List<Object?> get props => [shiftName, startTime, endTime];
}

@JsonSerializable(includeIfNull: false)
class ManualEntryTargetAttendance extends Equatable {
  const ManualEntryTargetAttendance({
    this.checkIn,
    this.checkOut,
  });

  final String? checkIn;
  final String? checkOut;

  factory ManualEntryTargetAttendance.fromJson(Map<String, dynamic> json) =>
      _$ManualEntryTargetAttendanceFromJson(json);

  Map<String, dynamic> toJson() => _$ManualEntryTargetAttendanceToJson(this);

  @override
  List<Object?> get props => [checkIn, checkOut];
}
