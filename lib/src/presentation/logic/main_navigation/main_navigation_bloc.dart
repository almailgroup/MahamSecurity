import 'dart:async';

import 'package:geolocator/geolocator.dart';
import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/utils/constants.dart';
import 'package:security_saas/src/utils/log.dart';

import 'main_navigation_event.dart';
import 'main_navigation_state.dart';

base class MainNavigationBloc extends BaseBloc<MainNavigationEvent, MainNavigationState>{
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
    on<GetCurrentLocation>(getCurrentLocation);
    on<SocketConnect>(_socketConnect);
    on<UserInactiveSocket>(_onUserInactiveSocket);
    on<GetNotificationCount>(_notificationCount);
  }

  final SocketClientService _socketClientService;
  final LocalStorageService _localStorageService;
  final AuthRepository _authRepository;
  final LoadingHandler _loadingHandler;

  @override
  Future<void> close() {
    _socketClientService.off(SocketEvent.forceLogout);
    _socketClientService.off(SocketEvent.notificationCount);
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
    _socketClientService.listen(SocketEvent.notificationCount, _handleNotificationCount);
  }

  void _handleForceLogout(dynamic data) {
    if (data != null) {
      add(const UserInactiveSocket());
    }
  }

  void _handleNotificationCount(dynamic data) {
    if (data != null) {
      add(GetNotificationCount(data['count'] as int));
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

  Future<void> _notificationCount(GetNotificationCount event, Emitter<MainNavigationState> emit) async {
    emit(state.copyWith(notificationCount: event.count));
  }

  void _offAllEvents() {
    _socketClientService.off(SocketEvent.forceLogout);
    _socketClientService.off(SocketEvent.notificationCount);
  }

  void _onDestinationChanged(MainNavigationDestinationChanged event, Emitter<MainNavigationState> emit) {
    emit(state.copyWith(destination: event.destination));
  }

  void _mainNavigationBackPressed(MainNavigationBackPressed event, Emitter<MainNavigationState> emit) {
    if (state.destination != MainNavDestination.home) {
      emit(state.copyWith(destination: MainNavDestination.home));
    }
  }

  Future<Position?> getCurrentLocation(GetCurrentLocation event, Emitter<MainNavigationState> emit) {
    final completer = Completer<Position?>();

    () async {
      try {
        LocationPermission permission = await Geolocator.checkPermission();
        if (permission == LocationPermission.denied) {
          LocationPermission permission = await Geolocator.checkPermission();
          permission = await Geolocator.requestPermission();
          if (permission == LocationPermission.denied) {
            return completer.completeError('Location permissions are denied.');
          }
        }

        if (permission == LocationPermission.deniedForever) {
          return completer.completeError('Location permissions are permanently denied.');
        }

        bool serviceEnabled = await Geolocator.isLocationServiceEnabled();
        if (!serviceEnabled) {
          return completer.completeError('Location services are disabled.');
        }

        final position = await Geolocator.getCurrentPosition(
          locationSettings: const LocationSettings(accuracy: LocationAccuracy.high),
        );
        completer.complete(position);
        Log.debug('position111=>${position.longitude}');
        emit(state.copyWith(position: position));
        Log.debug('position2222222=>${state.position?.longitude}');
      } catch (e) {
        final fallbackPosition = await Geolocator.getLastKnownPosition();
        completer.complete(fallbackPosition);
      }
    }();
    return completer.future;
  }
}
