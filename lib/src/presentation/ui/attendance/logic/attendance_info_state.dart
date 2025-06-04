import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/presentation/ui/attendance/widgets/widgets.dart';

final class AttendanceInfoState extends Equatable {
  final AttendanceArgs? args;
  final GuardAttendanceData? guardAttendanceInfoList;
  final bool isLoading;

  @override
  List<Object?> get props => [args, guardAttendanceInfoList, isLoading];

  const AttendanceInfoState({this.args, this.guardAttendanceInfoList, this.isLoading = true});

  AttendanceInfoState copyWith({AttendanceArgs? args, GuardAttendanceData? guardAttendanceInfoList, bool? isLoading}) {
    return AttendanceInfoState(
      args: args ?? this.args,
      guardAttendanceInfoList: guardAttendanceInfoList ?? this.guardAttendanceInfoList,
      isLoading: isLoading ?? this.isLoading,
    );
  }
}
