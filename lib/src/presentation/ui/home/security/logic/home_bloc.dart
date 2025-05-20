import 'dart:async';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:geocoding/geocoding.dart' as geocoding;
import 'package:geocoding/geocoding.dart';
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

        final position = await Geolocator.getCurrentPosition(
          locationSettings: const LocationSettings(accuracy: LocationAccuracy.high),
        );
        completer.complete(position);
      } catch (e) {
        final fallbackPosition = await Geolocator.getLastKnownPosition();
        completer.complete(fallbackPosition);
      }
    }();

    return completer.future;
  }

  Future<String?> getAddressFromCoordinates(double latitude, double longitude) async {
    try {
      List<Placemark> placeMarks = await placemarkFromCoordinates(latitude, longitude);
      if (placeMarks.isNotEmpty) {
        Placemark place = placeMarks[0];
        String street = place.street ?? '';
        String name = place.name ?? '';
        String subLocality = place.subLocality ?? '';
        String locality = place.locality ?? '';
        String administrativeArea = place.administrativeArea ?? '';
        String postalCode = place.postalCode ?? '';
        String country = place.country ?? '';

        List<String> addressParts = [name, street, subLocality, locality, administrativeArea, postalCode, country];
        return addressParts.where((part) => part.isNotEmpty).join(', ');
      } else {
        return 'No address found for the given coordinates.';
      }
    } catch (e) {
      return null;
    }
  }

  Future<void> getLocation(CurrentLocation event, Emitter<HomeState> emit) async {
    try {
      final position = await getCurrentLocation();
      if (emit.isDone) return;

      String? fullAddress = await getAddressFromCoordinates(position?.latitude ?? 0, position?.longitude ?? 0);

      /// when billing will be enable in console account comment above code and uncomment below code for get proper address.
      // final api = GoogleGeocodingApi(AppConstants.googleMapKey);
      // final address = await api.reverse('${position?.latitude ?? 0},${position?.longitude ?? 0}', language: 'en');
      // final fullAddress = address.results.first.formattedAddress;

      emit(state.copyWith(fullAddress: fullAddress ?? ''));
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
