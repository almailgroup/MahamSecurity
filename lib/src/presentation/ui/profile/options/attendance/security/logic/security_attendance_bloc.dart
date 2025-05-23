import 'package:bloc_concurrency/bloc_concurrency.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/data/model/attendance_model.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/security/logic/security_attendance_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/security/logic/security_attendance_state.dart';

base class SecurityAttendanceBloc extends BaseBloc<SecurityAttendanceEvent, SecurityAttendanceState> {
  SecurityAttendanceBloc() : super(const SecurityAttendanceState()) {
    on<MonthsList>(_monthsList, transformer: droppable());
    on<ChangeMonthTab>(_changeMonthTab);
    on<SecurityAttendanceList>(_attendanceList);
  }

  void _changeMonthTab(ChangeMonthTab event, Emitter<SecurityAttendanceState> emit) {
    emit(state.copyWith(selectMonthTab: event.tabIndex));
  }

  void _attendanceList(SecurityAttendanceList event, Emitter<SecurityAttendanceState> emit) {
    List<DateTime> getDays = getLast30Days(dateTime: DateTime.now());

    List<AttendanceModel> attendanceList =
        getDays
            .map(
              (element) => AttendanceModel(
                id: element.millisecondsSinceEpoch.toString(),
                dateTime: element,
                location: 'location',
                duration: '3h 50m',
                clockIn: DateTime.now(),
                clockOut: DateTime.now(),
              ),
            )
            .toList();

    emit(state.copyWith(attendanceList: attendanceList));
  }

  List<DateTime> getLast30Days({required DateTime dateTime}) {
    return List.generate(30, (index) {
      return dateTime.subtract(Duration(days: index));
    });
  }

  void _monthsList(SecurityAttendanceEvent event, Emitter<SecurityAttendanceState> emit) {
    final monthList = ['30 DAYS'];
    DateTime now = DateTime.now();
    for (int i = 1; i < 7; i++) {
      DateTime month = DateTime(now.year, now.month - i, 1);
      String formatted = DateFormat('MMM').format(month);

      monthList.add(formatted.toUpperCase());
    }
    emit(state.copyWith(monthsList: monthList));
  }
}
