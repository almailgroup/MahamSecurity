import 'dart:async';
import 'package:geocoding/geocoding.dart' as geocoding;
import 'package:geocoding/geocoding.dart';
import 'package:geolocator/geolocator.dart';
import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/presentation/logic/main_navigation.dart';
import 'package:security_saas/src/utils/log.dart';
import 'home_event.dart';
import 'home_state.dart';

base class HomeBloc extends BaseBloc<HomeEvent, HomeState> with HydratedMixin {
  HomeBloc() : super(const HomeState(destination: MainNavDestination.home)) {
    hydrate();
    on<CheckInEvent>(_checkIn);
    on<CurrentLocation>(getLocation);
    on<LogsList>(addLogEntry);
  }

  Future<void> _checkIn(CheckInEvent event, Emitter<HomeState> emit) async {
    final isNowCheckedIn = !state.isCheckIn;

    emit(state.copyWith(isCheckIn: isNowCheckedIn));

    if (isNowCheckedIn) {
      emit(state.copyWith(checkInTime: DateTime.now()));
    } else {
      emit(state.checkOut());
    }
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

  void addLogEntry(LogsList event, Emitter<HomeState> emit) {
    final List<DateTime> updatedList = [...(state.logsList ?? []), DateTime.now()];
    emit(state.copyWith(logsList: updatedList));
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

  @override
  HomeState? fromJson(Map<String, dynamic> json) {
    return state.copyWith(
      isCheckIn: json['isCheckIn'] as bool?,
      checkInTime: json['checkInTime'] != null ? DateTime.fromMillisecondsSinceEpoch(json['checkInTime'] as int) : null,
      logsList:
          (json['logsList'] as List<dynamic>?)?.map((e) => DateTime.fromMillisecondsSinceEpoch(e as int)).toList(),
    );
  }

  @override
  Map<String, dynamic>? toJson(HomeState state) {
    return {
      'isCheckIn': state.isCheckIn,
      'checkInTime': state.checkInTime?.millisecondsSinceEpoch,
      'logsList': state.logsList?.map((e) => e.millisecondsSinceEpoch).toList(),
    };
  }
}
