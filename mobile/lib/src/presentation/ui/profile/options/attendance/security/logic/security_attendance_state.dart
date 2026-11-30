import 'package:security_saas/src/core/base/base_state.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/presentation/presentation.dart';

final class SecurityAttendanceState extends ListState<GuardAttendanceData> {
  final List<ShiftModel>? shiftList;
  final List<String>? monthsList;
  final int selectMonthTab;
  final List<GuardAttendanceData>? guardAttendanceList;
  final bool isLoading;
  final String selectedYear;

  @override
  List<Object?> get props => [shiftList, monthsList, selectMonthTab, guardAttendanceList, isLoading, selectedYear];

  const SecurityAttendanceState({
    this.shiftList,
    this.monthsList,
    this.selectMonthTab = 0,
    this.selectedYear = '',
    this.guardAttendanceList,
    this.isLoading = true,
    super.data,
    super.error,
    super.loading,
  });

  @override
  SecurityAttendanceState copyWith({
    List<ShiftModel>? shiftList,
    List<String>? monthsList,
    int? selectMonthTab,
    String? selectedYear,
    List<GuardAttendanceData>? guardAttendanceList,
    bool? isLoading,
    List<GuardAttendanceData>? data,
    Object? error,
    bool? loading,
  }) {
    return SecurityAttendanceState(
      shiftList: shiftList ?? this.shiftList,
      monthsList: monthsList ?? this.monthsList,
      selectMonthTab: selectMonthTab ?? this.selectMonthTab,
      selectedYear: selectedYear ?? this.selectedYear,
      guardAttendanceList: guardAttendanceList ?? this.guardAttendanceList,
      isLoading: isLoading ?? this.isLoading,
      data: data ?? this.data,
      error: error ?? this.error,
      loading: loading ?? this.loading,
    );
  }
}
