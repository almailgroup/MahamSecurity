import 'dart:async';
import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:hydrated_bloc/hydrated_bloc.dart';

import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/request/request.dart';
import 'package:security_saas/src/presentation/logic/location_provider/location_provider_cubit.dart';
import 'package:security_saas/src/presentation/ui/sos/logic/sos_event.dart';
import 'package:security_saas/src/presentation/ui/sos/logic/sos_state.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:sensors_plus/sensors_plus.dart';

import '../../../../core/base/request_handler.dart';

base class SosBloc extends HydratedBloc<SosEvent, SosState> with RequestHandler {
  StreamSubscription<AccelerometerEvent>? _accelSub;

  /// Shake parameters:
  static const double _shakeThreshold = 15.0;
  static const int _shakeSlopTimeMs = 500;
  static const int _shakeCountResetTimeMs = 2000;
  int _shakeCount = 0;
  int _lastShakeTimestamp = 0;

  /// 5-minute window timer — starts on first SOS tap, resets after expiry.
  Timer? _windowTimer;
  Timer? _locationTimer;

  SosBloc({required GuardRepository guardRepository}) : _guardRepository = guardRepository, super(const SosState()) {
    on<IsSos>(isEmergency);
    on<StartSos>(_onStartSos);
    on<SendSos>(_onSendSos);
    on<StopSos>(_onStopSos);
    on<OnMessageChange>(_onMessageChanged);
    on<FetchCurrentLocation>(_fetchCurrentLocation);
    on<WindowExpired>(_onWindowExpired);
    on<SosValidationError>(_onSosValidationError);

    _initAccelerometer();
    _resumeWindowTimerIfNeeded();
  }

  final GuardRepository _guardRepository;

  @override
  void handleError(Object error, [StackTrace? stackTrace]) {
    onError(error, stackTrace ?? StackTrace.current);
  }

  @override
  Future<void> close() {
    _windowTimer?.cancel();
    _locationTimer?.cancel();
    _cancelAccelerometer();
    return super.close();
  }

  // ─────────────────────── HydratedBloc persistence ───────────────────────

  /// We only persist [sosCountInWindow] and [windowStartMs].
  /// transient fields (isSos, status, location) are intentionally NOT persisted.
  @override
  SosState? fromJson(Map<String, dynamic> json) {
    try {
      return SosState(
        sosCountInWindow: (json['sosCountInWindow'] as int?) ?? 0,
        windowStartMs: (json['windowStartMs'] as int?) ?? 0,
      );
    } catch (_) {
      return null;
    }
  }

  @override
  Map<String, dynamic>? toJson(SosState state) {
    return {'sosCountInWindow': state.sosCountInWindow, 'windowStartMs': state.windowStartMs};
  }

  /// On app restart, check if the 5-min window is still active and resume it.
  void _resumeWindowTimerIfNeeded() {
    final windowStartMs = state.windowStartMs;
    if (windowStartMs <= 0) return;

    final elapsed = DateTime.now().millisecondsSinceEpoch - windowStartMs;
    const windowMs = 5 * 60 * 1000;

    if (elapsed < windowMs) {
      final remaining = windowMs - elapsed;
      debugPrint('---------> Resuming 5-min window. ${remaining ~/ 1000}s remaining.');
      _windowTimer = Timer(Duration(milliseconds: remaining), () {
        add(WindowExpired());
      });
    } else {
      // Window already expired while app was closed — fire WindowExpired to reset count.
      if (state.sosCountInWindow > 0) {
        add(WindowExpired());
        debugPrint('---------> Window expired during app restart. Count reset.');
      }
    }
  }

  // ─────────────────────── Accelerometer ───────────────────────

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
      if (_lastShakeTimestamp + _shakeSlopTimeMs < now) {
        if (_lastShakeTimestamp + _shakeCountResetTimeMs < now) {
          debugPrint('---------> sec passed without shake → resetting count.');
          _shakeCount = 0;
        }
        _shakeCount++;
        _lastShakeTimestamp = now;
        debugPrint('---------> Shake #$_shakeCount detected at ${now}ms');

        if (_shakeCount >= 2) {
          debugPrint('Double shake! Firing StartSos.');
          _shakeCount = 0;
          if (state.sosCountInWindow > 1 && (state.message.value.trim().isEmpty)) {
            add(SosValidationError('validation_note_required'));
          } else {
            add(StartSos());
          }
        }
      } else {
        debugPrint('---------> Ignored (only ${now - _lastShakeTimestamp}ms since last shake)');
      }
    }
  }

  // ─────────────────────── Event Handlers ───────────────────────

  void isEmergency(IsSos event, Emitter<SosState> emit) {
    emit(state.copyWith(isSos: event.isSos));
  }

  void _onStartSos(StartSos event, Emitter<SosState> emit) {
    // Start 5-min window only on the FIRST tap (window not yet running).
    int windowStartMs = state.windowStartMs;
    if (_windowTimer == null || !_windowTimer!.isActive) {
      _windowTimer?.cancel();
      windowStartMs = DateTime.now().millisecondsSinceEpoch;
      _windowTimer = Timer(const Duration(minutes: 5), () {
        add(WindowExpired());
      });
      debugPrint('---------> 5-min window started at $windowStartMs.');
    }

    emit(
      state.copyWith(
        status: const ProgressStatus.processing(),
        windowStartMs: windowStartMs,
      ),
    );

    // Fetch location after a brief delay
    _locationTimer?.cancel();
    _locationTimer = Timer(const Duration(seconds: 5), () {
      add(FetchCurrentLocation());
    });

    add(IsSos(true));
  }

  void _onWindowExpired(WindowExpired event, Emitter<SosState> emit) {
    // Reset window counter — next tap starts a fresh 5-min window.
    emit(state.copyWith(sosCountInWindow: 0, windowStartMs: 0));
    debugPrint('---------> 5-min window expired. Count reset.');
  }

  Future<void> _onSendSos(SendSos event, Emitter<SosState> emit) async {
    add(IsSos(false));
    try {
      final result = await processRequest(
        () => _guardRepository.sendSOSAlert(
          request: SosAlertRequest(
            address: state.address,
            street: state.street,
            city: state.city,
            state: state.state,
            country: state.country,
            zipcode: state.zipCode,
            coordinates: [state.coordinates?.latitude ?? 0, state.coordinates?.longitude ?? 0],
            message: state.message.value,
          ),
        ),
      );
      if (result ?? false) {
        emit(state.copyWith(
          status: const ProgressStatus.success(true),
          sosCountInWindow: state.sosCountInWindow + 1,
        ));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  void _onStopSos(StopSos event, Emitter<SosState> emit) {
    _locationTimer?.cancel();
    add(IsSos(false));
    emit(state.copyWith(status: const ProgressStatus.failed('Cancel SOS')));
  }

  FutureOr<void> _onMessageChanged(OnMessageChange event, Emitter<SosState> emit) {
    emit(state.copyWith(message: ExtraInput.dirty(event.message)));
  }

  Future<void> _fetchCurrentLocation(FetchCurrentLocation event, Emitter<SosState> emit) async {
    emit(state.copyWith(fetchCurrentLocationStatus: const ProgressStatus.processing()));
    try {
      Address addressData = await getCurrentLocationData();
      emit(
        state.copyWith(
          address: addressData.fullAddress,
          street: addressData.street,
          city: addressData.city,
          state: addressData.state,
          country: addressData.country,
          zipCode: addressData.zipCode,
          coordinates: LatLng(addressData.coordinates?[0] ?? 0, addressData.coordinates?[1] ?? 0),
          fetchCurrentLocationStatus: const ProgressStatus.success(true),
        ),
      );
      add(SendSos());
    } catch (e) {
      emit(state.copyWith(fetchCurrentLocationStatus: const ProgressStatus.failed('Unable to fetch current location')));
      add(StopSos());
    }
  }

  void _onSosValidationError(SosValidationError event, Emitter<SosState> emit) {
    emit(state.copyWith(status: ProgressStatus.failed(event.error)));
  }
}
