import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';

part 'availability_setting_event.dart';

part 'availability_setting_state.dart';

base class AvailabilitySettingBloc extends BaseBloc<AvailabilitySettingEvent, AvailabilitySettingState> {
  final CompanyRepository companyRepository;
  final LoadingHandler loadingHandler;

  AvailabilitySettingBloc({required this.companyRepository, required this.loadingHandler})
    : super(const AvailabilitySettingState()) {
    on<SaveAvailability>(_getAvailability);
    on<UpdateAvailabilityDays>(_onSaveAvailabilityDays);
    on<ToggleDayAvailability>(_onToggleDayAvailability);

    add(const SaveAvailability(availableDays: []));
  }

  /// fetch current days available from api
  Future<void> _getAvailability(SaveAvailability event, Emitter<AvailabilitySettingState> emit) async {
    emit(state.copyWith(loading: true, error: null));
    try {
      var days = await processRequest(
        () {
          return companyRepository.getAvailabilityDays(request: state.data);
        },
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );

      emit(state.copyWith(data: days));
      emit(state.copyWith(loading: false, data: days));
    } catch (e, st) {
      handleError(error, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  /// call set day availability api
  Future<void> _onSaveAvailabilityDays(UpdateAvailabilityDays event, Emitter<AvailabilitySettingState> emit) async {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(() {
        return companyRepository.updateAvailabilityDays(days: event.activeDays);
      }, loadingHandler: loadingHandler.handleLoading);

      if (result != null) {
        emit(state.copyWith(data: event.activeDays, status: ProgressStatus.success(result)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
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
