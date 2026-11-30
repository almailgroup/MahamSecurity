import 'dart:async';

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
    required LoadingHandler loadingHandler,
  }) : _attendanceRepository = attendanceRepository,
       _loadingHandler = loadingHandler,
       super(ViewAttendanceInfoState(args: args, attendanceResponse: args?.attendanceResponse)) {
    on<EditManualAttendance>(_onEditManualAttendance);
    on<DeleteManualAttendance>(_onDeleteManualAttendance);
    on<AddManualAttendance>(_onAddManualAttendance);
    on<RefreshAttendanceInfo>(_onRefreshAttendanceInfo);
    on<BackgroundRefreshAttendanceInfo>(_onBackgroundRefreshAttendanceInfo);
  }

  final LoadingHandler _loadingHandler;
  final AttendanceRepository _attendanceRepository;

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
        if (state.attendanceResponse?.id != null) {
          final updatedData = await _attendanceRepository.companyAttendanceGetOne(
            attendanceId: state.attendanceResponse!.id,
          );
          emit(state.copyWith(attendanceResponse: updatedData, status: const ProgressStatus.success(true)));
        } else {
          emit(state.copyWith(status: const ProgressStatus.success(true)));
        }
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
        if (state.attendanceResponse?.id != null) {
          final updatedData = await _attendanceRepository.companyAttendanceGetOne(
            attendanceId: state.attendanceResponse!.id,
          );
          emit(state.copyWith(attendanceResponse: updatedData, deleteRecordStatus: const ProgressStatus.success(true)));
        } else {
          emit(state.copyWith(deleteRecordStatus: const ProgressStatus.success(true)));
        }
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(deleteRecordStatus: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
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

  Future<void> _onRefreshAttendanceInfo(RefreshAttendanceInfo event, Emitter<ViewAttendanceInfoState> emit) async {
    final currentData = state.attendanceResponse;
    if (currentData?.id == null) return;
    try {
      _loadingHandler.startLoading();
      final updatedData = await _attendanceRepository.companyAttendanceGetOne(attendanceId: currentData!.id);
      _loadingHandler.stopLoading();
      emit(state.copyWith(attendanceResponse: updatedData));
    } catch (e) {
      _loadingHandler.stopLoading();
    }
  }

  Future<void> _onBackgroundRefreshAttendanceInfo(BackgroundRefreshAttendanceInfo event, Emitter<ViewAttendanceInfoState> emit) async {
    final currentData = state.attendanceResponse;
    if (currentData?.id == null) return;
    
    emit(state.copyWith(isBackgroundRefreshing: true));
    try {
      final updatedData = await _attendanceRepository.companyAttendanceGetOne(attendanceId: currentData!.id);
      emit(state.copyWith(attendanceResponse: updatedData, isBackgroundRefreshing: false));
    } catch (e) {
      emit(state.copyWith(isBackgroundRefreshing: false));
    }
  }
}
