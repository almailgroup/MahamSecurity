import 'package:equatable/equatable.dart';
import 'package:geolocator/geolocator.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:security_saas/src/presentation/ui/common/location_provider/widgets/widgets.dart';

final class LocationProviderState extends Equatable {
  final GoogleMapController? mapController;
  final Position? currentPosition;
  final Set<Marker>? markers;
  final LocationArgs? args;

  @override
  List<Object?> get props => [mapController, currentPosition, markers, args];

  const LocationProviderState({this.mapController, this.currentPosition, this.markers, this.args});

  LocationProviderState copyWith({
    GoogleMapController? mapController,
    Position? currentPosition,
    Set<Marker>? markers,
    LocationArgs? args,
  }) {
    return LocationProviderState(
      mapController: mapController ?? this.mapController,
      currentPosition: currentPosition ?? this.currentPosition,
      markers: markers ?? this.markers,
      args: args ?? this.args,
    );
  }
}
