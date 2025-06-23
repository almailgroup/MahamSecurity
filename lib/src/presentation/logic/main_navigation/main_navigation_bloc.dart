import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/utils/constants.dart';
import 'package:security_saas/src/utils/log.dart';
import 'main_navigation_event.dart';
import 'main_navigation_state.dart';

base class MainNavigationBloc extends BaseBloc<MainNavigationEvent, MainNavigationState> {
  MainNavigationBloc({
    required SocketClientService socketClientService,
    required LocalStorageService localStorageService,
    required AuthRepository authRepository,
    required LoadingHandler loadingHandler,
  }) : _socketClientService = socketClientService,
       _localStorageService = localStorageService,
       _authRepository = authRepository,
       _loadingHandler = loadingHandler,
       super(const MainNavigationState(destination: MainNavDestination.home)) {
    on<MainNavigationDestinationChanged>(_onDestinationChanged);
    on<MainNavigationBackPressed>(_mainNavigationBackPressed);
    on<SocketConnect>(_socketConnect);
    on<UserInactiveSocket>(_onUserInactiveSocket);
  }

  final SocketClientService _socketClientService;
  final LocalStorageService _localStorageService;
  final AuthRepository _authRepository;
  final LoadingHandler _loadingHandler;

  @override
  Future<void> close() {
    _socketClientService.off(SocketEvent.forceLogout);
    _socketClientService.dispose();
    return super.close();
  }

  void _socketConnect(SocketConnect event, Emitter<MainNavigationState> emit) {
    if (!_socketClientService.connected) {
      _socketClientService.connect(authorization: _localStorageService.sessionToken);
    } else {
      //Socket Already Connected
      // emit(state.copyWith(socketConnected: true));
    }
    _socketClientService.addListener(SocketListener(onConnected: _onListenAllEvent, onDisconnect: _offAllEvents));
  }

  void _onListenAllEvent() {
    _socketClientService.listen(SocketEvent.forceLogout, _handleForceLogout);
  }

  void _handleForceLogout(dynamic data) {
    Log.debug('=============>_handleForceLogout $data ');
    if (data != null) {
      add(const UserInactiveSocket());
    }
  }

  Future<void> _onUserInactiveSocket(UserInactiveSocket event, Emitter<MainNavigationState> emit) async {
    try {
      emit(state.copyWith(logoutStatus: const ProgressStatus.processing()));
      await processRequest(_authRepository.userLogout, loadingHandler: _loadingHandler.handleLoading);
      emit(state.copyWith(logoutStatus: const ProgressStatus.success(true)));
    } catch (error, stackTrace) {
      emit(state.copyWith(logoutStatus: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  void _offAllEvents() {
    _socketClientService.off(SocketEvent.forceLogout);
  }

  void _onDestinationChanged(MainNavigationDestinationChanged event, Emitter<MainNavigationState> emit) {
    emit(MainNavigationState(destination: event.destination));
  }

  void _mainNavigationBackPressed(MainNavigationBackPressed event, Emitter<MainNavigationState> emit) {
    if (state.destination != MainNavDestination.home) {
      emit(state.copyWith(destination: MainNavDestination.home));
    }
  }
}
