import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/model/attendance_model.dart';

final class CompanyAttendanceState extends Equatable {
  final List<AttendanceModel>? attendanceList;

  @override
  List<Object?> get props => [attendanceList];

  const CompanyAttendanceState({this.attendanceList});

  CompanyAttendanceState copyWith({List<AttendanceModel>? attendanceList}) {
    return CompanyAttendanceState(attendanceList: attendanceList ?? this.attendanceList);
  }
}
