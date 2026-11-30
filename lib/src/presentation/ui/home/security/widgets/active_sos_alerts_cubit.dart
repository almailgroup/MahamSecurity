import 'dart:async';

import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/sos_history_response.dart';
import 'package:security_saas/src/utils/constants.dart';

class ActiveSosAlertsState extends Equatable {
  const ActiveSosAlertsState({this.alerts = const []});

  final List<SosHistoryResponse> alerts;

  ActiveSosAlertsState copyWith({List<SosHistoryResponse>? alerts}) {
    return ActiveSosAlertsState(alerts: alerts ?? this.alerts);
  }

  @override
  List<Object?> get props => [alerts];
}

class ActiveSosAlertsCubit extends Cubit<ActiveSosAlertsState> {
  ActiveSosAlertsCubit({
    required SocketClientService socketClientService,
  }) : _socketClientService = socketClientService,
       super(const ActiveSosAlertsState());

  static const Duration _alertTtl = Duration(minutes: 10);
  static const Duration _expiryCheckInterval = Duration(seconds: 30);

  final SocketClientService _socketClientService;

  Timer? _expiryTimer;
  bool _initialized = false;
  bool _awaitingSnapshot = false;
  SocketListener? _socketListener;

  void initialize() {
    if (_initialized) return;
    _initialized = true;

    _socketListener = SocketListener(onConnected: _onSocketReady, onReconnect: _onSocketReady);
    _socketClientService.addListener(_socketListener!);

    if (_socketClientService.connected) {
      _onSocketReady();
    }

    _startExpiryTimer();
  }

  void requestActiveAlerts() {
    if (!_initialized) return;
    _awaitingSnapshot = true;
    if (_socketClientService.connected) {
      _socketClientService.send(SocketEvent.getActiveSosAlerts);
    }
  }

  void _onSocketReady() {
    _socketClientService
      ..off(SocketEvent.getActiveSosAlerts)
      ..off(SocketOnEvent.sosAlert)
      ..listen(SocketEvent.getActiveSosAlerts, _handleActiveSosAlerts)
      ..listen(SocketOnEvent.sosAlert, _handleActiveSosAlerts);
    requestActiveAlerts();
  }

  void _handleActiveSosAlerts(dynamic data) {
    if (_isRemovalEvent(data)) {
      _handleRemoval(data);
      return;
    }

    final incoming = _parseAlerts(data);

    if (incoming.isEmpty) {
      if (_awaitingSnapshot) {
        _awaitingSnapshot = false;
        emit(state.copyWith(alerts: const []));
      }
      return;
    }

    if (_awaitingSnapshot) {
      _awaitingSnapshot = false;
      emit(state.copyWith(alerts: _sorted(_filterExpired(incoming))));
      return;
    }

    final merged = <String, SosHistoryResponse>{
      for (final alert in state.alerts)
        if (alert.id != null && alert.id!.isNotEmpty) alert.id!: alert,
    };
    for (final alert in incoming) {
      final id = alert.id?.trim();
      if (id != null && id.isNotEmpty) {
        merged[id] = alert;
      }
    }

    emit(state.copyWith(alerts: _sorted(_filterExpired(merged.values.toList()))));
  }

  bool _isRemovalEvent(dynamic data) {
    if (data is! Map) return false;
    final type = Map<String, dynamic>.from(data)['type']?.toString().toLowerCase();
    return type == 'remove' || type == 'removed' || type == 'delete' || type == 'deleted';
  }

  void _handleRemoval(dynamic data) {
    final toRemove = _parseAlerts(data is Map ? Map<String, dynamic>.from(data)['data'] ?? data : data);
    if (toRemove.isEmpty) return;

    final removeIds = toRemove.map((alert) => alert.id).whereType<String>().toSet();
    emit(state.copyWith(alerts: state.alerts.where((alert) => !removeIds.contains(alert.id)).toList()));
  }

  List<SosHistoryResponse> _parseAlerts(dynamic data) {
    if (data == null) return const [];

    if (data is List) {
      return data
          .whereType<Map<dynamic, dynamic>>()
          .map((entry) => SosHistoryResponse.fromJson(Map<String, dynamic>.from(entry)))
          .where((alert) => alert.id?.trim().isNotEmpty ?? false)
          .toList();
    }

    if (data is Map) {
      final map = Map<String, dynamic>.from(data);
      for (final key in ['data', 'alerts', 'activeAlerts', 'result']) {
        final nested = map[key];
        if (nested is List || nested is Map) {
          final parsed = _parseAlerts(nested);
          if (parsed.isNotEmpty) {
            return parsed;
          }
        }
      }
      if (map.containsKey('_id') || map.containsKey('id')) {
        return [SosHistoryResponse.fromJson(map)];
      }
    }

    return const [];
  }

  List<SosHistoryResponse> _filterExpired(List<SosHistoryResponse> alerts) {
    return alerts.where((alert) => !_isExpired(alert)).toList();
  }

  List<SosHistoryResponse> _sorted(List<SosHistoryResponse> alerts) {
    final sorted = List<SosHistoryResponse>.from(alerts);
    sorted.sort((a, b) {
      final aTime = a.createdAt ?? a.alertTime;
      final bTime = b.createdAt ?? b.alertTime;
      if (aTime == null && bTime == null) return 0;
      if (aTime == null) return 1;
      if (bTime == null) return -1;
      return bTime.compareTo(aTime);
    });
    return sorted;
  }

  bool _isExpired(SosHistoryResponse alert) {
    final createdAt = alert.createdAt ?? alert.alertTime;
    if (createdAt == null) return false;
    return DateTime.now().difference(createdAt.toUtc()) >= _alertTtl;
  }

  void _startExpiryTimer() {
    _expiryTimer?.cancel();
    _expiryTimer = Timer.periodic(_expiryCheckInterval, (_) => _removeExpiredAlerts());
  }

  void _removeExpiredAlerts() {
    final filtered = _filterExpired(state.alerts);
    if (filtered.length != state.alerts.length) {
      emit(state.copyWith(alerts: filtered));
    }
  }

  @override
  Future<void> close() {
    _expiryTimer?.cancel();
    if (_socketListener != null) {
      _socketClientService.removeListener(_socketListener!);
    }
    _socketClientService
      ..off(SocketEvent.getActiveSosAlerts)
      ..off(SocketOnEvent.sosAlert);
    return super.close();
  }
}
