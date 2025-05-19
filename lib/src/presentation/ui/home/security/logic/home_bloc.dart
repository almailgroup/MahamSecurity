import 'dart:async';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:geocoding/geocoding.dart' as geocoding;
import 'package:geolocator/geolocator.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/presentation/logic/main_navigation.dart';
import 'package:security_saas/src/utils/log.dart';
import 'home_event.dart';
import 'home_state.dart';

base class HomeBloc extends BaseBloc<HomeEvent, HomeState> {
  HomeBloc() : super(const HomeState(destination: MainNavDestination.home)) {
    on<CheckInEvent>(_checkIn);
    on<TimerTicked>(_onTimerTicked);
    on<CurrentLocation>(getLocation);
  }

  Timer? _timer;

  Future<void> _checkIn(CheckInEvent event, Emitter<HomeState> emit) async {
    final isNowCheckedIn = !state.isCheckIn;

    emit(state.copyWith(isCheckIn: isNowCheckedIn));

    if (isNowCheckedIn) {
      startTimer();
    } else {
      stopTimer();
    }
  }

  void startTimer() {
    _timer?.cancel();

    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (isClosed) {
        _timer?.cancel();
        return;
      }
      add(const TimerTicked()); // safely dispatch event
    });
  }

  void stopTimer() {
    _timer?.cancel();
    _timer = null;
  }

  void _onTimerTicked(TimerTicked event, Emitter<HomeState> emit) {
    emit(state.copyWith(duration: state.duration + const Duration(seconds: 1)));
  }

  @override
  Future<void> close() {
    stopTimer();
    return super.close();
  }

  Future<Position?> getCurrentLocation() {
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

        final position = await Geolocator.getCurrentPosition(locationSettings: const LocationSettings(accuracy: LocationAccuracy.high));
        completer.complete(position);
      } catch (e) {
        final fallbackPosition = await Geolocator.getLastKnownPosition();
        completer.complete(fallbackPosition);
      }
    }();

    return completer.future;
  }

  Future<void> getLocation(CurrentLocation event, Emitter<HomeState> emit) async {
    try {
      final position = await getCurrentLocation();
      if (emit.isDone) return;

      final place = await getLocationToAddress(latitude: position?.latitude ?? 0, longitude: position?.longitude ?? 0);

      final address =
          '${place?.name ?? ''} ${place?.subLocality ?? ''}, '
          '${place?.locality ?? ''}, ${place?.administrativeArea ?? ''}, ${place?.postalCode ?? ''}';

      emit(state.copyWith(fullAddress: address));
      Log.debug('address=====>$address');
      Log.debug('address=====>${place?.locality}');
      Log.debug('address=====>${place?.street}');
    } catch (error) {
      Log.debug('Location fetch error: $error');
    }
  }

  Future<geocoding.Placemark?> getLocationToAddress({required double latitude, required double longitude}) async {
    Log.debug('Latitude: $latitude $longitude');
    try {
      List<geocoding.Placemark> placeMarks = await geocoding.placemarkFromCoordinates(latitude, longitude);
      geocoding.Placemark place = placeMarks[0];
      return place;
    } catch (e) {
      Log.debug('ERROR ::$e');
      return null;
    }
  }
}
