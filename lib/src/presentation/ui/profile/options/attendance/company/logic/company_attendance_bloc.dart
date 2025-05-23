import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/logic/company_attendance_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/logic/company_attendance_state.dart';

base class CompanyAttendanceBloc extends BaseBloc<CompanyAttendanceEvent, CompanyAttendanceState> {
  CompanyAttendanceBloc() : super(const CompanyAttendanceState()) {
    on<CompanyAttendanceList>(_attendanceList);
  }

  void _attendanceList(CompanyAttendanceList event, Emitter<CompanyAttendanceState> emit) {
    emit(state.copyWith(attendanceList: []));
  }
}
