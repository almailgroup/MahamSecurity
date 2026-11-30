import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/response/attendance_response.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/view_attendance_info_screen.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

final class ViewAttendanceInfoState extends Equatable with FormzMixin {
  final ExtraInput checkInOutTime;
  final ViewAttendanceInfoArgs? args;
  final AttendanceResponse? attendanceResponse;
  final ProgressStatus<bool> status;
  final ProgressStatus<bool> deleteRecordStatus;
  final bool isBackgroundRefreshing;

  const ViewAttendanceInfoState({
    this.checkInOutTime = const ExtraInput.pure(),
    this.status = const ProgressStatus.initial(),
    this.deleteRecordStatus = const ProgressStatus.initial(),
    this.args,
    this.attendanceResponse,
    this.isBackgroundRefreshing = false,
  });

  @override
  List<FormzInput<Object, Object?>> get inputs => [checkInOutTime];

  @override
  List<Object?> get props => [checkInOutTime, status, deleteRecordStatus, args, attendanceResponse, isBackgroundRefreshing];

  ViewAttendanceInfoState copyWith({
    ExtraInput? checkInOutTime,
    ViewAttendanceInfoArgs? args,
    AttendanceResponse? attendanceResponse,
    ProgressStatus<bool>? status,
    ProgressStatus<bool>? deleteRecordStatus,
    bool? isBackgroundRefreshing,
  }) {
    return ViewAttendanceInfoState(
      checkInOutTime: checkInOutTime ?? this.checkInOutTime,
      args: args ?? this.args,
      attendanceResponse: attendanceResponse ?? this.attendanceResponse,
      status: status ?? this.status,
      deleteRecordStatus: deleteRecordStatus ?? this.deleteRecordStatus,
      isBackgroundRefreshing: isBackgroundRefreshing ?? this.isBackgroundRefreshing,
    );
  }
}
