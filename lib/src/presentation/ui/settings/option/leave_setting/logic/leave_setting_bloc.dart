import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/setting_repository.dart';
import 'package:security_saas/src/data/services/network/request/leave_setting.dart';
import 'package:security_saas/src/data/services/network/response/leave_setting.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_setting/logic/leave_setting_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_setting/logic/leave_setting_state.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

base class LeaveSettingBloc extends BaseBloc<LeaveSettingEvent, LeaveSettingState> {
  LeaveSettingBloc({required SettingRepository settingRepository, required LoadingHandler loadingHandler})
    : _settingRepository = settingRepository,
      _loadingHandler = loadingHandler,
      super(const LeaveSettingState()) {
    on<SaveLeaveSetting>(_onSaveLeaveSetting);
    on<OnAnnualPaidLeaveChanged>(_onAnnualPaidLeaveChanged);
    on<OnAnnualCompOffLeaveChanged>(_onAnnualCompOffLeaveChanged);
    on<OnAnnualFloaterLeaveChanged>(_onAnnualFloaterLeaveChanged);
    on<GetData>(_onGetData);
  }

  final SettingRepository _settingRepository;
  final LoadingHandler _loadingHandler;

  Future<void> _onSaveLeaveSetting(SaveLeaveSetting event, Emitter<LeaveSettingState> emit) async {
    if (state.isNotValid) return;

    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _settingRepository.leaveSetting(
          request: LeaveSettingRequest(
            annualPaidLeave: state.annualPaidLeaveDay.value.toDouble(),
            annualCompOffsLeave: state.annualCompOffLeaveDay.value.toDouble(),
            annualFloaterLeave: state.annualFloaterLeaveDay.value.toDouble(),
          ),
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result ?? false) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  FutureOr<void> _onAnnualPaidLeaveChanged(OnAnnualPaidLeaveChanged event, Emitter<LeaveSettingState> emit) {
    emit(state.copyWith(annualPaidLeaveDay: LeaveInput.dirty(event.value)));
  }

  FutureOr<void> _onAnnualCompOffLeaveChanged(OnAnnualCompOffLeaveChanged event, Emitter<LeaveSettingState> emit) {
    emit(state.copyWith(annualCompOffLeaveDay: LeaveInput.dirty(event.value)));
  }

  FutureOr<void> _onAnnualFloaterLeaveChanged(OnAnnualFloaterLeaveChanged event, Emitter<LeaveSettingState> emit) {
    emit(state.copyWith(annualFloaterLeaveDay: LeaveInput.dirty(event.value)));
  }

  Future<LeaveData?> _onGetData(GetData event, Emitter<LeaveSettingState> emit) async {
    try {
      final result = await processRequest(
        _settingRepository.getLeaveSetting,
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        event.callback(result);
      }
      return result;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return null;
    }
  }
}
