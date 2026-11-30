import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:google_geocoding_api/google_geocoding_api.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/logic/location_provider/location_provider_state.dart';
import 'package:security_saas/src/utils/constants.dart';

base class LocationCubit extends BaseCubit<LocationState> {
  LocationCubit()
    : super(LocationState(searchEventController: TextEditingController(), streetNameCtr: TextEditingController())) {
    getCurrentLocation();
  }

  void onGoogleMapCreated(GoogleMapController controller) {
    emit(state.copyWith(mapController: controller));
  }

  Future<void> getCurrentLocation() async {
    // bool isLocation = await PermissionHelper.location(context).checkLocationPermission();
    // if (!isLocation) return;
    Address address = await getCurrentLocationData();
    Set<Marker> markerSet = {};
    markerSet.add(
      Marker(
        markerId: MarkerId('${address.coordinates?[0] ?? 0}, ${address.coordinates?[1] ?? 0}'),
        position: LatLng(address.coordinates?[0] ?? 0, address.coordinates?[1] ?? 0),
      ),
    );
    emit(
      state.copyWith(
        markers: markerSet,
        fullAddress: address.fullAddress,
        latLong: LatLng(address.coordinates?[0] ?? 0, address.coordinates?[1] ?? 0),
      ),
    );
  }

  Future<void> onPickLocation(LatLng position) async {
    Set<Marker> markerSet = {};
    markerSet.add(
      Marker(
        markerId: MarkerId('${position.longitude}, ${position.latitude}'),
        position: LatLng(position.latitude, position.longitude),
      ),
    );
    await getLocationName(position);
    if (!isClosed) emit(state.copyWith(markers: markerSet));
  }

  Future<void> getLocationName(LatLng position) async {
    final api = GoogleGeocodingApi(AppConstants.googleMapKey, isLogged: true);
    final address = await api.reverse('${position.latitude},${position.longitude}', language: 'en');
    final fullAddress = address.results.first.formattedAddress;
    if (!isClosed) emit(state.copyWith(fullAddress: fullAddress, latLong: position));
  }

  Future<void> jumpToLocation(String value) async {
    emit(state.copyWith(searchEventController: TextEditingController(text: value), fullAddress: state.fullAddress));
    // context.hideKeyboard();
    GoogleGeocodingLocation geocodingLocation = await getLatLongFromAddress(address: value);
    if (geocodingLocation.lat != 0 && geocodingLocation.lng != 0) {
      state.mapController!.animateCamera(
        CameraUpdate.newCameraPosition(
          CameraPosition(zoom: 14, target: LatLng(geocodingLocation.lat, geocodingLocation.lng)),
        ),
      );
      await onPickLocation(LatLng(geocodingLocation.lat, geocodingLocation.lng));
    }
  }

  void clearController() {
    state.searchEventController.clear();
    emit(state.copyWith(markers: {}));
  }

  Future<GoogleGeocodingLocation> getLatLongFromAddress({required String address}) async {
    try {
      final api = GoogleGeocodingApi(AppConstants.googleMapKey);

      final latLng = await api.search(address, language: 'en');

      return GoogleGeocodingLocation(
        lat:
            latLng.results.first.geometry?.location.lat ?? /*pref.user?.address?.locationLat ?? */
            state.latLong?.latitude ??
            0,
        lng:
            latLng.results.first.geometry?.location.lng ?? /*pref.user?.address?.locationLat ??*/
            state.latLong?.longitude ??
            0,
      );
    } catch (e) {
      return const GoogleGeocodingLocation(lat: 0, lng: 0);
    }
  }
}

Future<Address> getCurrentLocationData() async {
  Position position = await Geolocator.getCurrentPosition(locationSettings: const LocationSettings());
  final address = await getAddressFromCoordinates(
    latitude: position.latitude,
    longitude: position.longitude,
  );
  if (address == null) {
    return const Address(
      fullAddress: '',
      country: null,
      state: null,
      city: null,
      street: null,
      zipCode: null,
    );
  }
  return address.copyWith(coordinates: [position.latitude, position.longitude]);
}

Future<Address?> getAddressFromCoordinates({
  required double latitude,
  required double longitude,
  String language = 'en',
}) async {
  final api = GoogleGeocodingApi(AppConstants.googleMapKey, isLogged: true);
  final address = await api.reverse('$latitude,$longitude', language: language);
  if (address.results.isEmpty) return null;
  final data = address.results.first;
  return extractAddressDetails(data).copyWith(coordinates: [latitude, longitude]);
}

Address extractAddressDetails(GoogleGeocodingResult result) {
  String street = '';
  String? city;
  String? state;
  String? country;
  String? zipCode;

  for (final component in result.addressComponents) {
    if (component.types.contains('locality')) {
      city = component.longName;
      street = result.formattedAddress.split(city).first.trim();
      if (street.endsWith(',')) {
        street = street.substring(0, street.length - 1).trim();
      }
    }
    if (component.types.contains('administrative_area_level_1')) {
      state = component.longName;
    }
    if (component.types.contains('country')) {
      country = component.longName;
    }
    if (component.types.contains('postal_code')) {
      zipCode = component.longName;
    }
  }

  return Address(
    fullAddress: result.formattedAddress,
    country: country,
    state: state,
    city: city,
    street: street,
    zipCode: zipCode,
  );
}
