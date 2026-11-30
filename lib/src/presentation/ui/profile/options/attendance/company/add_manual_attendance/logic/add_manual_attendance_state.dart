import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/view_attendance_info_screen.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

import '../../../../../../../../data/services/network/response/manual_shift_context_response.dart';

final class AddManualAttendanceState extends Equatable with FormzMixin {
  final ExtraInput guard;
  final ExtraInput scheduling;
  final ScheduleResponseData? selectSchedule;
  final ExtraInput selectDate;
  final ExtraInput checkInTime;
  final ExtraInput checkOutTime;
  final List<GuardResponseData> guardList;
  final List<ScheduleResponseData> schedulingList;
  final ProgressStatus<bool> status;
  final ViewAttendanceInfoArgs? args;
  final String? attendanceId;
  final DateTime? checkIn;
  final DateTime? checkOut;

  // New fields
  final ShiftContextData? shiftContext;
  final ProgressStatus<bool> shiftContextStatus;
  final int? actionType;
  final ExtraInput penaltyAmount;
  final ExtraInput reason;

  @override
  List<Object?> get props => [
    guard,
    scheduling,
    selectSchedule,
    selectDate,
    checkInTime,
    checkOutTime,
    guardList,
    schedulingList,
    status,
    args,
    attendanceId,
    checkIn,
    checkOut,
    shiftContext,
    shiftContextStatus,
    actionType,
    penaltyAmount,
    reason,
  ];

  const AddManualAttendanceState({
    this.guard = const ExtraInput.pure(),
    this.selectSchedule,
    this.scheduling = const ExtraInput.pure(),
    this.selectDate = const ExtraInput.pure(),
    this.checkInTime = const ExtraInput.pure(),
    this.checkOutTime = const ExtraInput.pure(),
    this.guardList = const [],
    this.schedulingList = const [],
    this.status = const ProgressStatus.initial(),
    this.args,
    this.attendanceId,
    this.checkIn,
    this.checkOut,
    this.shiftContext,
    this.shiftContextStatus = const ProgressStatus.initial(),
    this.actionType,
    this.penaltyAmount = const ExtraInput.pure('', 1),
    this.reason = const ExtraInput.pure(),
  });

  @override
  List<FormzInput<Object, Object?>> get inputs {
    List<FormzInput<Object, Object?>> result = [guard, scheduling, selectDate];
    // Absent doesn't require check-in/out
    if (actionType != 3) {
      result.add(checkInTime);
      result.add(checkOutTime);
    }
    // Penalty requires amount
    if (actionType == 1) {
      result.add(penaltyAmount);
    }
    // Action requires reason
    if (actionType != null) {
      result.add(reason);
    }
    return result;
  }

  AddManualAttendanceState copyWith({
    ExtraInput? guard,
    ExtraInput? scheduling,
    ScheduleResponseData? selectSchedule,
    ExtraInput? selectDate,
    ExtraInput? checkInTime,
    ExtraInput? checkOutTime,
    List<GuardResponseData>? guardList,
    List<ScheduleResponseData>? schedulingList,
    ProgressStatus<bool>? status,
    ViewAttendanceInfoArgs? args,
    String? attendanceId,
    DateTime? checkIn,
    DateTime? checkOut,
    ShiftContextData? shiftContext,
    ProgressStatus<bool>? shiftContextStatus,
    int? actionType,
    ExtraInput? penaltyAmount,
    ExtraInput? reason,
    bool clearActionType = false,
    bool clearShiftContext = false,
  }) {
    return AddManualAttendanceState(
      guard: guard ?? this.guard,
      scheduling: scheduling ?? this.scheduling,
      selectSchedule: selectSchedule ?? this.selectSchedule,
      selectDate: selectDate ?? this.selectDate,
      checkInTime: checkInTime ?? this.checkInTime,
      checkOutTime: checkOutTime ?? this.checkOutTime,
      guardList: guardList ?? this.guardList,
      schedulingList: schedulingList ?? this.schedulingList,
      status: status ?? this.status,
      args: args ?? this.args,
      attendanceId: attendanceId ?? this.attendanceId,
      checkIn: checkIn ?? this.checkIn,
      checkOut: checkOut ?? this.checkOut,
      shiftContext: clearShiftContext ? null : (shiftContext ?? this.shiftContext),
      shiftContextStatus: shiftContextStatus ?? this.shiftContextStatus,
      actionType: clearActionType ? null : (actionType ?? this.actionType),
      penaltyAmount: penaltyAmount ?? this.penaltyAmount,
      reason: reason ?? this.reason,
    );
  }
}
