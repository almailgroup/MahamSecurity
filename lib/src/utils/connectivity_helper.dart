import 'dart:async';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:security_saas/src/utils/log.dart';

class ConnectivityHelper {
  bool hasInternet = true;
  StreamSubscription<List<ConnectivityResult>>? _subscription;
  StreamController<bool>? _connectivityChangeStreamController;
  bool appInForeground = true;

  static ConnectivityHelper? _instance;

  ConnectivityHelper._private();

  factory ConnectivityHelper() => _instance ??= ConnectivityHelper._private();

  Stream<bool> get onConnectivityChanged =>
      (_connectivityChangeStreamController ??= StreamController<bool>.broadcast()).stream;

  Future<void> initialize() async {
    await Connectivity().checkConnectivity().then((value) {
      Log.debug('value ::$value');
      _onConnectivityChange(value);
    });
    _subscription = Connectivity().onConnectivityChanged.listen((event) {
      Log.debug('Cevent ::$event');
      _onConnectivityChange(event);
    });
  }

  void dispose() {
    _subscription?.cancel();
    _subscription = null;
    _connectivityChangeStreamController?.close();
    _connectivityChangeStreamController = null;
  }

  void _onConnectivityChange(List<ConnectivityResult> value) {
    for (final element in value) {
      hasInternet = element != ConnectivityResult.none;
      _connectivityChangeStreamController?.add(hasInternet);
    }
  }
}
