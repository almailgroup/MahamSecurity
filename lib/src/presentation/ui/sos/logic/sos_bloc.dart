import 'dart:async';
import 'dart:math';

import 'package:audio_session/audio_session.dart';
import 'package:flutter/foundation.dart';
import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:just_audio/just_audio.dart';
import 'package:security_saas/src/presentation/ui/sos/logic/sos_event.dart';
import 'package:security_saas/src/presentation/ui/sos/logic/sos_state.dart';
import 'package:security_saas/src/utils/log.dart';
import 'package:sensors_plus/sensors_plus.dart';

import '../../../../core/base/base_bloc.dart';


base class SosBloc extends BaseBloc<SosEvent, SosState> {
  final AudioPlayer _player = AudioPlayer();
  StreamSubscription<AccelerometerEvent>? _accelSub;
  Timer? _countdownTimer;

  /// Shake parameters:
  static const double _shakeThreshold = 15.0;
  static const int _shakeSlopTimeMs = 500;
  static const int _shakeCountResetTimeMs = 2000;
  int _shakeCount = 0;
  int _lastShakeTimestamp = 0;
  SosBloc() : super(const SosState.idle()) {
    /// 1) Listen for incoming events
    on<ShakeDetected>(_onShakeDetected);
    on<ManualStop>(_onManualStop);
    on<Tick>(_onTick);

    /// 2) Kick off accelerometer subscription
    _initAccelerometer();
  }


  @override
  Future<void> close() {
    _cancelAccelerometer();
    _cancelCountdownTimer();
    _player.dispose();
    return super.close();
  }

  /// ---------------- Accelerometer Logic ----------------

  void _initAccelerometer() {
    _accelSub = SensorsPlatform.instance
        .accelerometerEventStream()
        .listen(_handleAccelerometerEvent);
  }

  void _cancelAccelerometer() {
    _accelSub?.cancel();
    _accelSub = null;
  }

  void _handleAccelerometerEvent(AccelerometerEvent event) {
    final now = DateTime.now().millisecondsSinceEpoch;
    final magnitude =
    sqrt(event.x * event.x + event.y * event.y + event.z * event.z);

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
          add(const ShakeDetected());
        }
      } else {
        /// If we're within 300 ms of the last shake, ignore:
        debugPrint('---------->>>> — Ignored (only ${(now - _lastShakeTimestamp).toString()} ms since last shake)');
      }
    }
  }

  Future<void> _onShakeDetected(
      ShakeDetected event, Emitter<SosState> emit) async {
    if (state.isIdle) {
      /// If currently idle, start the alarm
      await _startAlarm(emit);
    }
    /// If already running, stop early
    // else {
    //   await _stopAlarm(emit);
    // }
  }

  Future<void> _onManualStop(
      ManualStop event, Emitter<SosState> emit) async {
    if (state.isRunning) {
      await _stopAlarm(emit);
    }
  }

  Future<void> _onTick(Tick event, Emitter<SosState> emit) async {
    if (state.isRunning) {
      final remaining = state.remainingSeconds - 1;
      if (remaining <= 0) {
        await _stopAlarm(emit);
      } else {
        emit(SosState.running(remaining));
      }
    }
  }

  /// ---------------- Internal Alarm Logic ----------------

  Future<void> _startAlarm(Emitter<SosState> emit) async {
    try {
      /// 1) Play the SOS audio in a loop
      final session = await AudioSession.instance;
      session.interruptionEventStream.listen((event) {
        Log.error('Interruption event: ${event.type}');
      });
      await session.configure(const AudioSessionConfiguration.music());
      await session.setActive(true);

      await _player.setAudioSource(AudioSource.asset('assets/audio/sos.mp3'),
        initialPosition: Duration.zero,
        preload: true,
      );
      /// await _player.setAsset('assets/audio/sos.mp3');
      await _player.setVolume(1.0);
      _player.setLoopMode(LoopMode.all);
      _player.play();

      /// 2) Initialize countdown at 60 seconds
      emit(const SosState.running(60));

      /// 3) Start a periodic timer that ticks every second
      _cancelCountdownTimer();
      _countdownTimer = Timer.periodic(const Duration(seconds: 1), (_) {
        add(const Tick());
      });
    } catch (e) {
      /// If loading fails, go back to idle
      emit(const SosState.idle());
    }
  }

  Future<void> _stopAlarm(Emitter<SosState> emit) async {
    /// Cancel any running countdown
    _cancelCountdownTimer();

    /// Stop playback
    await _player.pause();
    await _player.seek(Duration.zero);

    /// Return to idle
    emit(const SosState.idle());
  }

  void _cancelCountdownTimer() {
    _countdownTimer?.cancel();
    _countdownTimer = null;
  }
}
