import 'dart:async';
import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:just_audio/just_audio.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/request/request.dart';
import 'package:security_saas/src/presentation/logic/location_provider/location_provider_cubit.dart';
import 'package:security_saas/src/presentation/ui/sos/logic/sos_event.dart';
import 'package:security_saas/src/presentation/ui/sos/logic/sos_state.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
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

  SosBloc({required GuardRepository guardRepository, required LoadingHandler loadingHandler})
    : _loadingHandler = loadingHandler,
      _guardRepository = guardRepository,
      super(const SosState()) {
    on<IsSos>(isEmergency);
    on<StartSos>(_onStartSos);
    on<SendSos>(_onSendSos);
    on<StopSos>(_onStopSos);
    on<OnMessageChange>(_onMessageChanged);
    on<FetchCurrentLocation>(_fetchCurrentLocation);

    /// 2) Kick off accelerometer subscription
    _initAccelerometer();
  }

  final GuardRepository _guardRepository;
  final LoadingHandler _loadingHandler;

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
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result ?? false) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  void _onStopSos(StopSos event, Emitter<SosState> emit) {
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
    } catch (e) {
      emit(state.copyWith(fetchCurrentLocationStatus: const ProgressStatus.failed('Unable to fetch current location')));
    }
  }
}
