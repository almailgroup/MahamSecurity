import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/presentation/ui/attendance/widgets/widgets.dart';

final class AttendanceInfoState extends Equatable {
  final AttendanceArgs? args;
  final GuardAttendanceData? guardAttendanceInfoData;
  final bool isLoading;

  @override
  List<Object?> get props => [args, guardAttendanceInfoData, isLoading];

  const AttendanceInfoState({this.args, this.guardAttendanceInfoData, this.isLoading = true});

  AttendanceInfoState copyWith({AttendanceArgs? args, GuardAttendanceData? guardAttendanceInfoList, bool? isLoading}) {
    return AttendanceInfoState(
      args: args ?? this.args,
      guardAttendanceInfoData: guardAttendanceInfoList ?? guardAttendanceInfoData,
      isLoading: isLoading ?? this.isLoading,
    );
  }
}
