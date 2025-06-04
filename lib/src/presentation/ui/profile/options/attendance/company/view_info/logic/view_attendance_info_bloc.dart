import 'dart:async';

import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/repository/attendance_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/logic/view_attendance_info_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/logic/view_attendance_info_state.dart';

base class ViewAttendanceInfoBloc extends BaseBloc<ViewAttendanceInfoEvent, ViewAttendanceInfoState> {
  ViewAttendanceInfoBloc({required AttendanceRepository attendanceRepository, required LoadingHandler loadingHandler})
    : _attendanceRepository = attendanceRepository,
      _loadingHandler = loadingHandler,
      super(const ViewAttendanceInfoState()) {
    on<EditManualAttendance>(_onEditManualAttendance);
    on<DeleteManualAttendance>(_onDeleteManualAttendance);
  }

  final LoadingHandler _loadingHandler;
  final AttendanceRepository _attendanceRepository;

  FutureOr<void> _onEditManualAttendance(EditManualAttendance event, Emitter<dynamic> emit) {}

  FutureOr<void> _onDeleteManualAttendance(DeleteManualAttendance event, Emitter<dynamic> emit) {}
}
