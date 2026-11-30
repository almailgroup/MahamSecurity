import 'dart:async';

import 'package:geolocator/geolocator.dart';
import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/chat_socket_bus.dart';
import 'package:security_saas/src/utils/constants.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/event/event_dispatcher.dart';
import 'package:security_saas/src/utils/event/events.dart';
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
    on<GetCurrentLocation>(getCurrentLocation);
    on<MainSocketConnect>(_socketConnect);
    on<MainSocketDisConnect>(_socketDisConnect);
    on<UserInactiveSocket>(_onUserInactiveSocket);
    on<GetNotificationCount>(_notificationCount);
    on<GetRolePermissionSocket>(_getRolePermissionSocket);
  }

  final SocketClientService _socketClientService;
  final LocalStorageService _localStorageService;
  final AuthRepository _authRepository;
  final LoadingHandler _loadingHandler;

  bool _socketListening = false;

  void _socketConnect(MainSocketConnect event, Emitter<MainNavigationState> emit) {
    if (!_socketListening) {
      _socketListening = true;
      _socketClientService.addListener(
        SocketListener(onConnected: _onListenAllEvent, onReconnect: _onListenAllEvent),
      );
    }
    _socketClientService.ensureConnected(authorization: _localStorageService.sessionToken);
  }

  void _onListenAllEvent() {
    _socketClientService.off(SocketEvent.forceLogout);
    _socketClientService.off(SocketEvent.notificationCount);
    _socketClientService.off(SocketEvent.notification);
    _socketClientService.off(SocketEvent.roleUpdated);
    _socketClientService.listen(SocketEvent.forceLogout, _handleForceLogout);
    _socketClientService.listen(SocketEvent.notificationCount, _handleNotificationCount);
    _socketClientService.listen(SocketEvent.notification, _handleNotification);
    _socketClientService.listen(SocketEvent.roleUpdated, _roleUpdated);
    ChatSocketBus.instance.attach(_socketClientService);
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

  void _handleNotification(dynamic data) {
    if (data is! Map) return;
    if (data['type']?.toString() != 'new') return;
    if (!notificationRefreshesPendingCounts(_readNotificationType(data['data']))) return;
    EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
  }

  int? _readNotificationType(dynamic payload) {
    if (payload is! Map) return null;
    final nested = payload['data'];
    final raw = payload['notificationType'] ?? (nested is Map ? nested['notificationType'] : null);
    if (raw is num) return raw.toInt();
    return int.tryParse(raw?.toString() ?? '');
  }

  void _roleUpdated(dynamic data) {
    if (_localStorageService.userData?.userType == UserType.companyRole.value) {
      add(const GetRolePermissionSocket());
    }
  }

  Future<void> _onUserInactiveSocket(UserInactiveSocket event, Emitter<MainNavigationState> emit) async {
    emit(state.copyWith(logoutStatus: const ProgressStatus.processing()));
    _loadingHandler.handleLoading(true);
    try {
      final hasSession = _localStorageService.sessionToken?.isNotEmpty ?? false;
      if (hasSession) {
        try {
          await _authRepository.userLogout();
        } catch (_) {
          // Session may already be invalid (e.g. refresh-token returned 401).
        }
      }
    } finally {
      _loadingHandler.handleLoading(false);
    }
    emit(state.copyWith(logoutStatus: const ProgressStatus.success(true)));
  }

  Future<void> _notificationCount(GetNotificationCount event, Emitter<MainNavigationState> emit) async {
    emit(state.copyWith(notificationCount: event.count));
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
          locationSettings: const LocationSettings(accuracy: LocationAccuracy.high, timeLimit: Duration(seconds: 15)),
        );

        emit(state.copyWith(position: position));
        completer.complete(position);
      } catch (e) {
        try {
          final position = await Geolocator.getCurrentPosition(
            locationSettings: const LocationSettings(
              accuracy: LocationAccuracy.medium,
              timeLimit: Duration(seconds: 8),
            ),
          );
          emit(state.copyWith(position: position));
          completer.complete(position);
        } catch (e) {
          final fallbackPosition = await Geolocator.getLastKnownPosition();
          completer.complete(fallbackPosition);
        }
      }
    }();
    return completer.future;
  }

  FutureOr<void> _socketDisConnect(MainSocketDisConnect event, Emitter<MainNavigationState> emit) {
    ChatSocketBus.instance.detach(_socketClientService);
    _socketClientService.off(SocketEvent.forceLogout);
    _socketClientService.off(SocketEvent.roleUpdated);
    _socketClientService.off(SocketEvent.notificationCount);
    _socketClientService.off(SocketEvent.notification);
    _socketClientService.dispose();
  }

  Future<void> _getRolePermissionSocket(GetRolePermissionSocket event, Emitter<MainNavigationState> emit) async {
    emit(state.copyWith(permissionStatus: const ProgressStatus.processing()));
    await Future.delayed(
      const Duration(milliseconds: 100),
      () {},
    ).whenComplete(() => emit(state.copyWith(permissionStatus: const ProgressStatus.success(true))));
  }
}
