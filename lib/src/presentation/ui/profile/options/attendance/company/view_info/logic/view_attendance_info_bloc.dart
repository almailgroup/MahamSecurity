import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/attendance_repository.dart';
import 'package:security_saas/src/data/services/network/request/attendance.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/logic/view_attendance_info_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/logic/view_attendance_info_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/view_attendance_info_screen.dart';

base class ViewAttendanceInfoBloc extends BaseBloc<ViewAttendanceInfoEvent, ViewAttendanceInfoState> {
  ViewAttendanceInfoBloc({
    ViewAttendanceInfoArgs? args,
    required AttendanceRepository attendanceRepository,
    required CommonRepository commonRepository,
    required LoadingHandler loadingHandler,
  }) : _attendanceRepository = attendanceRepository,
       _commonRepository = commonRepository,
       _loadingHandler = loadingHandler,
       super(ViewAttendanceInfoState(args: args, attendanceResponse: args?.attendanceResponse)) {
    on<EditManualAttendance>(_onEditManualAttendance);
    on<DeleteManualAttendance>(_onDeleteManualAttendance);
    on<AddManualAttendance>(_onAddManualAttendance);
  }

  final LoadingHandler _loadingHandler;
  final AttendanceRepository _attendanceRepository;
  final CommonRepository _commonRepository;

  Future<void> _onEditManualAttendance(EditManualAttendance event, Emitter<ViewAttendanceInfoState> emit) async {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _attendanceRepository.updateManualAttendance(
          request: UpdateAttendanceRequest(
            type: event.type,
            attendanceId: event.attendanceId,
            date: event.date,
            time: event.time,
          ),
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        final timezone = _commonRepository.getCompanyTimeZone();
        updateData(
          emit,
          event.attendanceId,
          event.type,
          event.date,
          event.time,
          checkIn: result.checkIn ?? getTimezoneCurrentDate(timezone),
          checkOut: result.checkOut ?? getTimezoneCurrentDate(timezone),
        );
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> _onDeleteManualAttendance(DeleteManualAttendance event, Emitter<ViewAttendanceInfoState> emit) async {
    emit(state.copyWith(deleteRecordStatus: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _attendanceRepository.deleteManualAttendance(id: event.id),
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      if (result ?? false) {
        deleteData(emit, event.id);
        emit(state.copyWith(deleteRecordStatus: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(deleteRecordStatus: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  /// delete locally from list
  void deleteData(Emitter<ViewAttendanceInfoState> emit, String id) {
    AttendanceResponse? data = state.attendanceResponse;
    List<Attendance>? list = List.from(data?.attendances ?? []);
    Attendance attendanceData = list.firstWhere((element) => element.id == id);
    final checkInOutDifference = ((attendanceData.checkOut ?? DateTime.now()).difference(
      attendanceData.checkIn ?? DateTime.now(),
    )).inMinutes;
    list.removeWhere((element) => element.id == id);
    emit(
      state.copyWith(
        attendanceResponse: data?.copyWith(
          attendances: list,
          effectiveMinutes: data.effectiveMinutes?.minus(checkInOutDifference),
        ),
      ),
    );
  }

  /// update locally from list
  void updateData(
    Emitter<ViewAttendanceInfoState> emit,
    String id,
    int type,
    String date,
    String time, {
    required DateTime checkIn,
    required DateTime checkOut,
  }) {
    AttendanceResponse? data = state.attendanceResponse;
    List<Attendance>? list = List.from(data?.attendances ?? []);

    int index = list.indexWhere((e) => e.id == id);
    if (type == 1) {
      list[index] = list[index].copyWith(checkIn: checkIn);
    } else {
      list[index] = list[index].copyWith(checkOut: checkOut);
    }

    final effectiveMinutes = calculateTotalDurationInMinutes(list);

    emit(
      state.copyWith(
        attendanceResponse: data?.copyWith(attendances: list, effectiveMinutes: effectiveMinutes.toInt()),
      ),
    );
  }

  double calculateTotalDurationInMinutes(List<Attendance>? list) {
    double totalMinutes = 0.0;

    for (final Attendance date in list ?? []) {
      DateTime checkIn = date.checkIn ?? DateTime.now();
      DateTime checkOut = date.checkOut ?? DateTime.now();
      Duration duration = checkOut.difference(checkIn);
      totalMinutes += duration.inMinutes;
    }

    return totalMinutes;
  }

  FutureOr<void> _onAddManualAttendance(AddManualAttendance event, Emitter<ViewAttendanceInfoState> emit) {
    final attendancesList = List<Attendance>.from(state.attendanceResponse!.attendances!);
    attendancesList.add(event.attendance);
    int effectiveMinutes = state.attendanceResponse?.effectiveMinutes ?? 0;
    int grossMinutes = state.attendanceResponse?.grossMinutes ?? 0;
    int extraMinutes = (event.attendance.checkOut ?? DateTime.now())
        .difference(event.attendance.checkIn ?? DateTime.now())
        .inMinutes;

    effectiveMinutes = effectiveMinutes + extraMinutes;
    grossMinutes = grossMinutes + extraMinutes;

    final attendanceResponse = state.attendanceResponse?.copyWith(
      attendances: attendancesList,
      effectiveMinutes: effectiveMinutes,
      grossMinutes: grossMinutes,
    );
    emit(state.copyWith(attendanceResponse: attendanceResponse));
  }
}

extension on int? {
  int minus(int checkInOutDifference) {
    return this != null ? this! - checkInOutDifference : 0;
  }
}
