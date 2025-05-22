import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/data/data.dart';
import 'main_navigation_event.dart';
import 'main_navigation_state.dart';

base class MainNavigationBloc extends BaseBloc<MainNavigationEvent, MainNavigationState> {
  MainNavigationBloc({required CommonRepository commonRepository})
    : _commonRepository = commonRepository,
      super(const MainNavigationState(destination: MainNavDestination.home)) {
    on<MainNavigationDestinationChanged>(_onDestinationChanged);
    on<MainNavigationBackPressed>(_mainNavigationBackPressed);
  }

  final CommonRepository _commonRepository;



  void _onDestinationChanged(MainNavigationDestinationChanged event, Emitter<MainNavigationState> emit) {
    emit(MainNavigationState(destination: event.destination));
  }

  void _mainNavigationBackPressed(MainNavigationBackPressed event, Emitter<MainNavigationState> emit) {
    if (state.destination != MainNavDestination.home) {
      emit(state.copyWith(destination: MainNavDestination.home));
    }
  }
}
