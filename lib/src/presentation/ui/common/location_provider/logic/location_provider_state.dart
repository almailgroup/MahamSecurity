import 'package:equatable/equatable.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';

final class LocationProviderState extends Equatable {
  final GoogleMapController? mapController;

  @override
  List<Object?> get props => [mapController];

  const LocationProviderState({this.mapController});

  LocationProviderState copyWith({GoogleMapController? mapController}) {
    return LocationProviderState(mapController: mapController ?? this.mapController);
  }
}
