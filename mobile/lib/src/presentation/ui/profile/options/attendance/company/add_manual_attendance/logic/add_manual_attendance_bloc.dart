import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/attendance_repository.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/request/attendance.dart';
import 'package:security_saas/src/data/services/network/response/attendance_response.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart' show GuardResponseData;
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/add_manual_attendance/logic/add_manual_attendance_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/add_manual_attendance/logic/add_manual_attendance_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/view_attendance_info_screen.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/guard_selection.dart';

base class AddManualAttendanceBloc extends BaseBloc<AddManualAttendanceEvent, AddManualAttendanceState> {
  AddManualAttendanceBloc({
    required AttendanceRepository attendanceRepository,
    required GuardRepository guardRepository,
    required CompanyRepository companyRepository,
    required CommonRepository commonRepository,
    required LoadingHandler loadingHandler,
    ViewAttendanceInfoArgs? args,
  }) : _attendanceRepository = attendanceRepository,
       _guardRepository = guardRepository,
       _companyRepository = companyRepository,
       _commonRepository = commonRepository,
       _loadingHandler = loadingHandler,
       super(AddManualAttendanceState(args: args)) {
    on<FetchGuardList>(getGuardList);
    on<InitializeFromAttendanceInfo>(_initializeFromAttendanceInfo);
    on<ChangeGuard>(_changeGuard);
    on<ChangeSchedule>(_changeSchedule);
    on<ChangeDate>(_changeDate);
    on<ChangeCheckTime>(_changeCheckTime);
    on<FetchShiftContext>(_fetchShiftContext);
    on<ChangeActionType>(_changeActionType);
    on<ChangePenaltyAmount>(_changePenaltyAmount);
    on<ChangeReason>(_changeReason);
    on<AddManualAttendance>(_addManualAttendance);
  }

  final LoadingHandler _loadingHandler;
  final GuardRepository _guardRepository;
  final CompanyRepository _companyRepository;
  final CommonRepository _commonRepository;
  final AttendanceRepository _attendanceRepository;

  Future<void> _addManualAttendance(AddManualAttendance event, Emitter<AddManualAttendanceState> emit) async {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final guardId = _resolveGuardId();
      if (guardId == null) {
        emit(
          state.copyWith(
            status: ProgressStatus.failed(AppLocalizations.current.selectEmployeeFirst),
          ),
        );
        return;
      }

      final isFromViewInfo = state.args?.moduleType == AttendanceActionType.fromViewInfo.value;
      final isAddFromDay = state.args?.moduleType == AttendanceActionType.addFromDay.value;
      final existingAttendanceId = state.args?.attendanceResponse?.attendances?.firstOrNull?.id ?? state.args?.attendanceResponse?.id;

      // Adding from the day + button matches web: times-only creates a new session.
      if (isAddFromDay && state.actionType == null) {
        final result = await processRequest(
          () => _attendanceRepository.createManualAttendanceTimes(
            request: AttendanceRequest(
              guardId: guardId,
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
        if (result == null) {
          emit(state.copyWith(status: const ProgressStatus.initial()));
          return;
        }
        emit(
          state.copyWith(
            attendanceId: result,
            status: const ProgressStatus.success(true),
          ),
        );
        return;
      }

      // 1. If editing from View Info AND no special Entry Action is selected:
      // Perform time-only session update(s) via POST /attendance/manual/update
      if (isFromViewInfo && state.actionType == null) {
        final attendanceId = existingAttendanceId ?? state.attendanceId;
        if (attendanceId != null) {
          if (state.checkInTime.value.isNotEmpty) {
            await processRequest(
              () => _attendanceRepository.updateManualAttendance(
                request: UpdateAttendanceRequest(
                  type: 1,
                  attendanceId: attendanceId,
                  date: state.selectDate.value,
                  time: state.checkInTime.value.convertToHHmmFormat(
                    inputFormat: DateFormat('h:mm a', 'en_US'),
                    outputFormat: DateFormat('HH:mm', 'en_US'),
                  ),
                ),
              ),
              loadingHandler: _loadingHandler.handleLoading,
            );
          }
          if (state.checkOutTime.value.isNotEmpty) {
            await processRequest(
              () => _attendanceRepository.updateManualAttendance(
                request: UpdateAttendanceRequest(
                  type: 2,
                  attendanceId: attendanceId,
                  date: state.selectDate.value,
                  time: state.checkOutTime.value.convertToHHmmFormat(
                    inputFormat: DateFormat('h:mm a', 'en_US'),
                    outputFormat: DateFormat('HH:mm', 'en_US'),
                  ),
                ),
              ),
              loadingHandler: _loadingHandler.handleLoading,
            );
          }

          emit(
            state.copyWith(
              attendanceId: attendanceId,
              status: const ProgressStatus.success(true),
            ),
          );
          return;
        }
      }

      // 2. Otherwise (New manual entry OR special Entry Action selected):
      // Call POST /attendance/manual/create
      final effectiveActionType = state.actionType ?? 5; // Default to 5 (EDIT_ATTENDANCE) if null
      final result = await processRequest(
        () => _attendanceRepository.createManualAttendance(
          request: AttendanceRequest(
            guardId: guardId,
            schedulingId: state.scheduling.value,
            date: state.selectDate.value,
            checkInTime: effectiveActionType == 3 ? null : state.checkInTime.value.convertToHHmmFormat(
              inputFormat: DateFormat('h:mm a', 'en_US'),
              outputFormat: DateFormat('HH:mm', 'en_US'),
            ),
            checkOutTime: effectiveActionType == 3 ? null : state.checkOutTime.value.convertToHHmmFormat(
              inputFormat: DateFormat('h:mm a', 'en_US'),
              outputFormat: DateFormat('HH:mm', 'en_US'),
            ),
            actionType: effectiveActionType,
            penaltyAmount: effectiveActionType == 1 ? num.tryParse(state.penaltyAmount.value) : null,
            reason: state.actionType != null ? state.reason.value : null,
            attendanceId: isFromViewInfo ? existingAttendanceId : null,
          ),
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(
          state.copyWith(
            attendanceId: result,
            checkIn: null,
            checkOut: null,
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
    final moduleType = state.args?.moduleType;
    if (moduleType == AttendanceActionType.fromViewInfo.value || moduleType == AttendanceActionType.addFromDay.value) {
      return;
    }

    _loadingHandler.handleLoading(true);
    try {
      final guards = await _guardRepository.getGuardList(page: 0);
      emit(state.copyWith(guardList: guards));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    } finally {
      _loadingHandler.handleLoading(false);
    }
  }

  Future<void> _initializeFromAttendanceInfo(
    InitializeFromAttendanceInfo event,
    Emitter<AddManualAttendanceState> emit,
  ) async {
    final attendance = state.args?.attendanceResponse;
    if (attendance == null) return;

    final guardId = attendance.guard?.id;
    final guardName = attendance.guard?.name ?? '';
    final scheduleId = attendance.schedule?.id;
    if (guardId == null || scheduleId == null) return;

    final guardEntry = GuardResponseData(
      id: guardId,
      name: guardName,
      isActive: ActiveStatus.active.value,
    );
    final scheduleEntry = _scheduleFromAttendance(attendance);
    final timezone = _commonRepository.getCompanyTimeZone();
    final dateStr = attendance.date?.convertUtcToZone(timezone) ?? '';
    final isAddFromDay = state.args?.moduleType == AttendanceActionType.addFromDay.value;

    String checkInTimeStr = '';
    String checkOutTimeStr = '';
    if (!isAddFromDay && attendance.attendances != null && attendance.attendances!.isNotEmpty) {
      final lastSession = attendance.attendances!.last;
      if (lastSession.checkIn != null) {
        checkInTimeStr = lastSession.checkIn!.convertUtcToZone(timezone, 'hh:mm a');
      }
      if (lastSession.checkOut != null && !(lastSession.autoCheckedOut ?? false)) {
        checkOutTimeStr = lastSession.checkOut!.convertUtcToZone(timezone, 'hh:mm a');
      }
    }

    emit(
      state.copyWith(
        guardList: [guardEntry],
        guard: ExtraInput.dirty(guardName),
        schedulingList: scheduleEntry != null ? [scheduleEntry] : const [],
        selectSchedule: scheduleEntry,
        scheduling: ExtraInput.dirty(scheduleId),
        selectDate: dateStr.isNotEmpty ? ExtraInput.dirty(dateStr) : state.selectDate,
        checkInTime: checkInTimeStr.isNotEmpty ? ExtraInput.dirty(checkInTimeStr) : state.checkInTime,
        checkOutTime: checkOutTimeStr.isNotEmpty ? ExtraInput.dirty(checkOutTimeStr) : state.checkOutTime,
      ),
    );

    if (!isAddFromDay || dateStr.isEmpty) return;

    emit(state.copyWith(shiftContextStatus: const ProgressStatus.processing(), clearShiftContext: true));
    try {
      final shiftContextRes = await processRequest(
        () => _attendanceRepository.getManualShiftContext(
          guardId: guardId,
          schedulingId: scheduleId,
          date: dateStr,
        ),
      );
      emit(
        state.copyWith(
          shiftContext: shiftContextRes?.shiftContext,
          shiftContextStatus: const ProgressStatus.success(true),
        ),
      );
    } catch (error) {
      emit(state.copyWith(shiftContextStatus: ProgressStatus.failed(error)));
    }
  }

  String? _resolveGuardId() {
    final moduleType = state.args?.moduleType;
    if (moduleType == AttendanceActionType.fromViewInfo.value || moduleType == AttendanceActionType.addFromDay.value) {
      return state.args?.attendanceResponse?.guard?.id ?? state.guardList.firstOrNull?.id;
    }
    return resolveSelectedGuardId(
      guards: state.guardList,
      selectedLabel: state.guard.value,
      originalId: state.args?.attendanceResponse?.guard?.id,
      originalName: state.args?.attendanceResponse?.guard?.name,
    );
  }

  ScheduleResponseData? _scheduleFromAttendance(AttendanceResponse attendance) {
    final scheduleId = attendance.schedule?.id;
    if (scheduleId == null) return null;

    return ScheduleResponseData(
      id: scheduleId,
      isCancel: CancelStatus.active.value,
      fromDate: attendance.schedule?.fromDate,
      toDate: attendance.schedule?.toDate,
      site: attendance.site != null
          ? Guard(id: attendance.site!.id, name: attendance.site!.name)
          : null,
      shift: attendance.shifting != null
          ? Shift(
              id: attendance.shifting!.id,
              shiftName: attendance.shifting!.shiftName,
              startTime: attendance.shifting!.startTime,
              endTime: attendance.shifting!.endTime,
            )
          : null,
    );
  }

  FutureOr<void> _changeCheckTime(ChangeCheckTime event, Emitter<AddManualAttendanceState> emit) {
    if (event.type == CheckTimeType.checkOut) {
      emit(state.copyWith(checkOutTime: ExtraInput.dirty(event.value)));
    } else {
      emit(state.copyWith(checkInTime: ExtraInput.dirty(event.value)));
    }
  }

  FutureOr<void> _changeDate(ChangeDate event, Emitter<AddManualAttendanceState> emit) {
    final newState = state.copyWith(selectDate: ExtraInput.dirty(event.value));
    emit(newState);
    if (newState.guard.isValid && newState.scheduling.isValid && newState.selectDate.isValid) {
      add(FetchShiftContext());
    }
  }

  Future<void> _changeGuard(ChangeGuard event, Emitter<AddManualAttendanceState> emit) async {
    final selected = findGuardBySelection(state.guardList, event.value);
    final guardId = selected?.id;
    if (selected == null || guardId == null || guardId.isEmpty) {
      handleError(AppLocalizations.current.selectEmployee, StackTrace.current);
      return;
    }
    emit(
      state.copyWith(
        guard: ExtraInput.dirty(guardSelectionLabel(selected, state.guardList)),
        scheduling: const ExtraInput.dirty(''),
        schedulingList: [],
        selectSchedule: const ScheduleResponseData(),
      ),
    );
    try {
      final result = await processRequest(
        () => _companyRepository.getScheduleList(page: 0, guardId: guardId),
        loadingHandler: _loadingHandler.handleLoading,
      );
      emit(state.copyWith(schedulingList: result));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  FutureOr<void> _changeSchedule(ChangeSchedule event, Emitter<AddManualAttendanceState> emit) {
    final newState = state.copyWith(scheduling: ExtraInput.dirty(event.value?.id ?? ''), selectSchedule: event.value);
    emit(newState);
    if (newState.guard.isValid && newState.scheduling.isValid && newState.selectDate.isValid) {
      add(FetchShiftContext());
    }
  }

  Future<void> _fetchShiftContext(FetchShiftContext event, Emitter<AddManualAttendanceState> emit) async {
    emit(state.copyWith(shiftContextStatus: const ProgressStatus.processing(), clearShiftContext: true));
    try {
      final guardId = _resolveGuardId();
      if (guardId == null || state.scheduling.value.isEmpty || state.selectDate.value.isEmpty) return;

      final result = await _attendanceRepository.getManualShiftContext(
        guardId: guardId,
        schedulingId: state.scheduling.value,
        date: state.selectDate.value,
      );
      emit(state.copyWith(
        shiftContext: result.shiftContext,
        shiftContextStatus: const ProgressStatus.success(true),
      ));
    } catch (error) {
      emit(state.copyWith(shiftContextStatus: ProgressStatus.failed(error)));
    }
  }

  FutureOr<void> _changeActionType(ChangeActionType event, Emitter<AddManualAttendanceState> emit) {
    emit(state.copyWith(actionType: event.value, clearActionType: event.value == null));
  }

  FutureOr<void> _changePenaltyAmount(ChangePenaltyAmount event, Emitter<AddManualAttendanceState> emit) {
    emit(state.copyWith(penaltyAmount: ExtraInput.dirty(event.value, minLength: 1)));
  }

  FutureOr<void> _changeReason(ChangeReason event, Emitter<AddManualAttendanceState> emit) {
    emit(state.copyWith(reason: ExtraInput.dirty(event.value)));
  }
}
