import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/setting_repository.dart';
import 'package:security_saas/src/presentation/ui/settings/option/common_setting/logic/common_setting_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/common_setting/logic/common_setting_state.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

base class CommonSettingBloc extends BaseBloc<CommonSettingEvent, CommonSettingState> {
  CommonSettingBloc({required SettingRepository settingRepository, required LoadingHandler loadingHandler})
    : _settingRepository = settingRepository,
      _loadingHandler = loadingHandler,
      super(const CommonSettingState()) {
    on<AttendanceSettingEvent>(onSaveAttendanceSetting);
    on<AttendanceOnChangeEvent>(onAttendanceChanged);
    on<GetAttendanceSettingEvent>(getAttendanceSetting);
  }

  final SettingRepository _settingRepository;
  final LoadingHandler _loadingHandler;

  Future<void> onSaveAttendanceSetting(AttendanceSettingEvent event, Emitter<CommonSettingState> emit) async {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _settingRepository.attendanceSetting(type: 1, days: state.attendanceDays.value.toInt()),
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

  void onAttendanceChanged(AttendanceOnChangeEvent event, Emitter<CommonSettingState> emit) {
    emit(state.copyWith(attendanceDays: ExtraInput.dirty(event.value, minLength: 1)));
  }

  Future<void> getAttendanceSetting(GetAttendanceSettingEvent event, Emitter<CommonSettingState> emit) async {
    try {
      final result = await processRequest(
        _settingRepository.getAttendanceSetting,
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(data: result, attendanceDays: ExtraInput.dirty('${result.first.days}', minLength: 1)));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }
}
