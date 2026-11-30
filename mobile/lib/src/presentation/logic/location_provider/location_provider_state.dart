import 'package:equatable/equatable.dart';
import 'package:flutter/material.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';

class LocationState extends Equatable {
  final Set<Marker>? markers;
  final GoogleMapController? mapController;
  final String fullAddress;
  final LatLng? latLong;
  final TextEditingController searchEventController;
  final TextEditingController streetNameCtr;

  @override
  List<Object?> get props => [markers, mapController, fullAddress, latLong, searchEventController, streetNameCtr];

  const LocationState({
    this.markers,
    this.mapController,
    this.fullAddress = '',
    this.latLong,
    required this.searchEventController,
    required this.streetNameCtr,
  });

  LocationState copyWith({
    Set<Marker>? markers,
    GoogleMapController? mapController,
    String? fullAddress,
    LatLng? latLong,
    TextEditingController? searchEventController,
    TextEditingController? streetNameCtr,
  }) {
    return LocationState(
      markers: markers ?? this.markers,
      mapController: mapController ?? this.mapController,
      fullAddress: fullAddress ?? this.fullAddress,
      latLong: latLong ?? this.latLong,
      searchEventController: searchEventController ?? this.searchEventController,
      streetNameCtr: streetNameCtr ?? this.streetNameCtr,
    );
  }
}
