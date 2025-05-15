import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/ui/settings/logic/settings_event.dart';
import 'package:security_saas/src/presentation/ui/settings/logic/settings_state.dart';

base class SettingsBloc extends BaseBloc<SettingsEvent, SettingsState> {
  SettingsBloc({required CommonRepository commonRepository})
    : _commonRepository = commonRepository,
      super(SettingsState(notificationStatus: commonRepository.getNotificationStatus())){
    on<SettingsNotificationsStatusChanged>(_onNotificationsStatusChanged);
  }
  final CommonRepository _commonRepository;

  FutureOr<void> _onNotificationsStatusChanged(
      SettingsNotificationsStatusChanged event,
      Emitter<SettingsState> emit,
      ) async {
    _commonRepository.updateNotificationStatus(event.status);
    emit(state.copyWith(notificationStatus: event.status));
  }
}
