import 'dart:async';
import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:just_audio/just_audio.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/presentation/ui/sos/logic/sos_event.dart';
import 'package:security_saas/src/presentation/ui/sos/logic/sos_state.dart';
import 'package:sensors_plus/sensors_plus.dart';

base class SosBloc extends BaseBloc<SosEvent, SosState> {
  final AudioPlayer _player = AudioPlayer();
  StreamSubscription<AccelerometerEvent>? _accelSub;

  /// Shake parameters:
  static const double _shakeThreshold = 15.0;
  static const int _shakeSlopTimeMs = 500;
  static const int _shakeCountResetTimeMs = 2000;
  int _shakeCount = 0;
  int _lastShakeTimestamp = 0;

  SosBloc() : super(const SosState()) {
    on<IsSos>(isEmergency);
    on<StartSos>(_onStartSos);
    on<SendSos>(_onSendSos);
    on<StopSos>(_onStopSos);

    /// 2) Kick off accelerometer subscription
    _initAccelerometer();
  }

  @override
  Future<void> close() {
    _cancelAccelerometer();
    _player.dispose();
    return super.close();
  }

  /// ---------------- Accelerometer Logic ----------------

  void _initAccelerometer() {
    _accelSub = SensorsPlatform.instance.accelerometerEventStream().listen(_handleAccelerometerEvent);
  }

  void _cancelAccelerometer() {
    _accelSub?.cancel();
    _accelSub = null;
  }

  void _handleAccelerometerEvent(AccelerometerEvent event) {
    final now = DateTime.now().millisecondsSinceEpoch;
    final magnitude = sqrt(event.x * event.x + event.y * event.y + event.z * event.z);

    if (magnitude > _shakeThreshold) {
      /// 1) Debounce: ignore if less than 300 ms since last shake
      if (_lastShakeTimestamp + _shakeSlopTimeMs < now) {
        /// 2) Reset count if more than 2000 ms since last shake
        if (_lastShakeTimestamp + _shakeCountResetTimeMs < now) {
          debugPrint('---------->>>> sec passed without shake → resetting count.');
          _shakeCount = 0;
        }

        /// 3) Increment and record this shake
        _shakeCount++;
        _lastShakeTimestamp = now;
        debugPrint('---------->>>> Shake #$_shakeCount detected at ${now}ms');

        /// 4) If we’ve hit 3 shakes in the 3 s window → fire event
        if (_shakeCount >= 3) {
          debugPrint('Triple shake! Firing ShakeDetected.');
          _shakeCount = 0; // reset immediately
          add(StartSos());
        }
      } else {
        /// If we're within 300 ms of the last shake, ignore:
        debugPrint('---------->>>> — Ignored (only ${(now - _lastShakeTimestamp).toString()} ms since last shake)');
      }
    }
  }

  void isEmergency(IsSos event, Emitter<SosState> emit) {
    emit(state.copyWith(isSos: event.isSos));
  }

  void _onStartSos(StartSos event, Emitter<SosState> emit) {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    add(IsSos(true));
  }

  FutureOr<void> _onSendSos(SendSos event, Emitter<SosState> emit) {
    add(IsSos(false));
    emit(state.copyWith(status: const ProgressStatus.success(true)));
  }

  void _onStopSos(StopSos event, Emitter<SosState> emit) {
    add(IsSos(false));
    emit(state.copyWith(status: const ProgressStatus.failed('Cancel SOS')));
  }
}
