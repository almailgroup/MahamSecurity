import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/utils/log.dart';

import '../../../../../../core/core.dart';

part 'availability_setting_event.dart';

part 'availability_setting_state.dart';

base class AvailabilitySettingBloc extends BaseBloc<AvailabilitySettingEvent, AvailabilitySettingState>  {
  final CompanyRepository companyRepository;
  final LoadingHandler loadingHandler;

  AvailabilitySettingBloc({required this.companyRepository, required this.loadingHandler})
    : super(const AvailabilitySettingState()) {
    on<SaveAvailability>(_onSaveAvailability);
    on<UpdateAvailabilityDays>(_onUpdateAvailabilityDays);
    on<ToggleDayAvailability>(_onToggleDayAvailability);

    add(const SaveAvailability(availableDays: []));
  }

  /// fetch current days available from api
  Future<void> _onSaveAvailability(SaveAvailability event, Emitter<AvailabilitySettingState> emit) async {
    emit(state.copyWith(loading: true, error: null));
    try {
      var days = await processRequest(
        () {
          return companyRepository.getAvailabilityDays(state.data);
        },
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );

      Log.error('_getDayList $days');
      emit(state.copyWith(data: days));
      emit(state.copyWith(loading: false, data: days));
    } catch (e, st) {
      handleError(error, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  /// call set day availability api
  Future<void> _onUpdateAvailabilityDays(UpdateAvailabilityDays event, Emitter<AvailabilitySettingState> emit) async {
    emit(state.copyWith(loading: true, error: null));
    try {
      final success = await processRequest(
        () {
          return companyRepository.updateAvailabilityDays(days: event.activeDays);
        },
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );

      if (success == true) {
        emit(state.copyWith(loading: false, data: event.activeDays));
      } else {
        emit(state.copyWith(loading: false));
      }
    } catch (e, st) {
      handleError(error, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  /// switch changes for day availability
  void _onToggleDayAvailability(ToggleDayAvailability event, Emitter<AvailabilitySettingState> emit) {
    final currentDays = List<int>.from(state.data);
    if (event.isAvailable) {
      if (!currentDays.contains(event.dayIndex)) {
        currentDays.add(event.dayIndex);
      }
    } else {
      currentDays.remove(event.dayIndex);
    }
    emit(state.copyWith(data: currentDays));
  }

}
