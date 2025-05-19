import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/model/attendance_model.dart';
import 'package:security_saas/src/presentation/presentation.dart';

final class AttendanceState extends Equatable {
  final List<ShiftModel>? shiftList;
  final List<String>? monthsList;
  final int selectMonthTab;
  final List<AttendanceModel>? attendanceList;

  @override
  List<Object?> get props => [shiftList, monthsList, selectMonthTab, attendanceList];

  const AttendanceState({this.shiftList, this.monthsList, this.selectMonthTab = 0, this.attendanceList});

  AttendanceState copyWith({
    List<ShiftModel>? shiftList,
    List<String>? monthsList,
    int? selectMonthTab,
    List<AttendanceModel>? attendanceList,
  }) {
    return AttendanceState(
      shiftList: shiftList ?? this.shiftList,
      monthsList: monthsList ?? this.monthsList,
      selectMonthTab: selectMonthTab ?? this.selectMonthTab,
      attendanceList: attendanceList ?? this.attendanceList,
    );
  }
}
