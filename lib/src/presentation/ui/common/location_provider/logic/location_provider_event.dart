import 'package:google_maps_flutter/google_maps_flutter.dart';

sealed class LocationProviderEvent {}

final class OnMapCreated extends LocationProviderEvent {
  final GoogleMapController? controller;

  OnMapCreated({this.controller});
}

final class OnGetCurrentLocation extends LocationProviderEvent {
  OnGetCurrentLocation();
}

final class OnMapTap extends LocationProviderEvent {
  final LatLng position;
  OnMapTap(this.position);
}
