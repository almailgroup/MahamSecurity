import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/presentation/presentation.dart';

final class SecurityAttendanceState extends Equatable {
  final List<ShiftModel>? shiftList;
  final List<String>? monthsList;
  final int selectMonthTab;
  final List<GuardAttendanceData>? guardAttendanceList;
  final bool isLoading;

  @override
  List<Object?> get props => [shiftList, monthsList, selectMonthTab, guardAttendanceList, isLoading];

  const SecurityAttendanceState({
    this.shiftList,
    this.monthsList,
    this.selectMonthTab = 0,
    this.guardAttendanceList,
    this.isLoading = true,
  });

  SecurityAttendanceState copyWith({
    List<ShiftModel>? shiftList,
    List<String>? monthsList,
    int? selectMonthTab,
    List<GuardAttendanceData>? guardAttendanceList,
    bool? isLoading,
  }) {
    return SecurityAttendanceState(
      shiftList: shiftList ?? this.shiftList,
      monthsList: monthsList ?? this.monthsList,
      selectMonthTab: selectMonthTab ?? this.selectMonthTab,
      guardAttendanceList: guardAttendanceList ?? this.guardAttendanceList,
      isLoading: isLoading ?? this.isLoading,
    );
  }
}
