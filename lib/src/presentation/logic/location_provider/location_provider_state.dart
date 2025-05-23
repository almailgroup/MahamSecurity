

import 'package:equatable/equatable.dart';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';

class LocationState extends Equatable {
  final Set<Marker>? markers;
  final Position? currentPosition;
  final GoogleMapController? mapController;
  final String fullAddress;
  final LatLng? latLong;
  final TextEditingController searchEventController;
  final TextEditingController streetNameCtr;

  @override
  List<Object?> get props => [
    markers,
    currentPosition,
    mapController,
    fullAddress,
    latLong,
    searchEventController,
    streetNameCtr,
  ];

  const LocationState({
    this.markers,
    this.currentPosition,
    this.mapController,
    this.fullAddress = '',
    this.latLong,
    required this.searchEventController,
    required this.streetNameCtr,
  });

  LocationState copyWith({
    Set<Marker>? markers,
    Position? currentPosition,
    GoogleMapController? mapController,
    String? fullAddress,
    LatLng? latLong,
    TextEditingController? searchEventController,
    TextEditingController? streetNameCtr,
  }) {
    return LocationState(
      markers: markers ?? this.markers,
      currentPosition: currentPosition ?? this.currentPosition,
      mapController: mapController ?? this.mapController,
      fullAddress: fullAddress ?? this.fullAddress,
      latLong: latLong ?? this.latLong,
      searchEventController: searchEventController ?? this.searchEventController,
      streetNameCtr: streetNameCtr ?? this.streetNameCtr,
    );
  }
}
