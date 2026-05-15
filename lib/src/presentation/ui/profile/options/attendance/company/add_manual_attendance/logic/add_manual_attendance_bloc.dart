import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/attendance_repository.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/request/attendance.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/add_manual_attendance/logic/add_manual_attendance_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/add_manual_attendance/logic/add_manual_attendance_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/view_attendance_info_screen.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

base class AddManualAttendanceBloc extends BaseBloc<AddManualAttendanceEvent, AddManualAttendanceState> {
  AddManualAttendanceBloc({
    required AttendanceRepository attendanceRepository,
    required GuardRepository guardRepository,
    required CompanyRepository companyRepository,
    required LoadingHandler loadingHandler,
    ViewAttendanceInfoArgs? args,
  }) : _attendanceRepository = attendanceRepository,
       _guardRepository = guardRepository,
       _companyRepository = companyRepository,
       _loadingHandler = loadingHandler,
       super(AddManualAttendanceState(args: args)) {
    on<FetchGuardList>(getGuardList);
    on<ChangeGuard>(_changeGuard);
    on<ChangeSchedule>(_changeSchedule);
    on<ChangeDate>(_changeDate);
    on<ChangeCheckTime>(_changeCheckTime);
    on<AddManualAttendance>(_addManualAttendance);
  }

  final LoadingHandler _loadingHandler;
  final GuardRepository _guardRepository;
  final CompanyRepository _companyRepository;
  final AttendanceRepository _attendanceRepository;

  Future<void> _addManualAttendance(AddManualAttendance event, Emitter<AddManualAttendanceState> emit) async {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _attendanceRepository.createManualAttendance(
          request: AttendanceRequest(
            guardId: state.guardList.firstWhere((e) => e.name == state.guard.value).id,
            schedulingId: state.scheduling.value,
            date: state.selectDate.value,
            checkInTime: state.checkInTime.value.convertToHHmmFormat(
              inputFormat: DateFormat('h:mm a', 'en_US'),
              outputFormat: DateFormat('HH:mm', 'en_US'),
            ),
            checkOutTime: state.checkOutTime.value.convertToHHmmFormat(
              inputFormat: DateFormat('h:mm a', 'en_US'),
              outputFormat: DateFormat('HH:mm', 'en_US'),
            ),
          ),
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(
          state.copyWith(
            attendanceId: result.id,
            checkIn: result.checkIn,
            checkOut: result.checkOut,
            status: const ProgressStatus.success(true),
          ),
        );
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> getGuardList(FetchGuardList event, Emitter<AddManualAttendanceState> emit) async {
    try {
      final result = await processRequest(
        () => _guardRepository.getGuardList(page: 0),
        loadingHandler: _loadingHandler.handleLoading,
      );
      emit(state.copyWith(guardList: result));
      if (state.args?.moduleType == AttendanceActionType.fromViewInfo.value) {
        final selectGuard = state.guardList.firstWhereOrNull(
          (element) => element.name == state.args?.attendanceResponse?.guard?.name,
        );
        add(ChangeGuard(value: selectGuard?.name ?? ''));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  FutureOr<void> _changeCheckTime(ChangeCheckTime event, Emitter<AddManualAttendanceState> emit) {
    if (event.type == CheckTimeType.checkOut) {
      emit(state.copyWith(checkOutTime: ExtraInput.dirty(event.value)));
    } else {
      emit(state.copyWith(checkInTime: ExtraInput.dirty(event.value)));
    }
  }

  FutureOr<void> _changeDate(ChangeDate event, Emitter<AddManualAttendanceState> emit) {
    emit(state.copyWith(selectDate: ExtraInput.dirty(event.value)));
  }

  Future<void> _changeGuard(ChangeGuard event, Emitter<AddManualAttendanceState> emit) async {
    emit(
      state.copyWith(
        guard: ExtraInput.dirty(event.value),
        scheduling: const ExtraInput.dirty(''),
        schedulingList: [],
        selectSchedule: const ScheduleResponseData(),
      ),
    );
    try {
      final result = await _companyRepository.getScheduleList(
        page: 0,
        guardId: state.guardList.firstWhere((e) => e.name == state.guard.value).id,
      );
      emit(state.copyWith(schedulingList: result));
      if (state.args?.moduleType == AttendanceActionType.fromViewInfo.value) {
        ScheduleResponseData? selectSchedule = state.schedulingList.firstWhereOrNull(
          (element) => element.site?.id == state.args?.attendanceResponse?.site?.id,
        );
        add(ChangeSchedule(value: selectSchedule));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  FutureOr<void> _changeSchedule(ChangeSchedule event, Emitter<AddManualAttendanceState> emit) {
    emit(state.copyWith(scheduling: ExtraInput.dirty(event.value?.id ?? ''), selectSchedule: event.value));
  }
}
