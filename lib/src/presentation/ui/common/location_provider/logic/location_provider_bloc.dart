import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/presentation/ui/common/location_provider/widgets/widgets.dart';
import 'location_provider_event.dart';
import 'location_provider_state.dart';

base class LocationProviderBloc extends BaseBloc<LocationProviderEvent, LocationProviderState> {
  LocationProviderBloc({this.args}) : super(LocationProviderState(args: args)) {
    on<OnMapCreated>(onGoogleMapCreated);
    on<OnGetCurrentLocation>(getCurrentLocation);
  }

  final LocationArgs? args;

  void onGoogleMapCreated(OnMapCreated event, Emitter<LocationProviderState> emit) {
    emit(state.copyWith(mapController: event.controller));
  }

  // Future<void> getCurrentLocation(OnGetCurrentLocation event, Emitter<LocationProviderState> emit) async {
  //   Position position = await Geolocator.getCurrentPosition(locationSettings: const LocationSettings());
  //   Set<Marker> markerSet = {};
  //   markerSet.add(
  //     Marker(
  //       markerId: MarkerId('${position.longitude}, ${position.latitude}'),
  //       position: LatLng(position.latitude, position.longitude),
  //     ),
  //   );
  //   emit(state.copyWith(currentPosition: position, markers: markerSet));
  // }
  Future<void> getCurrentLocation(OnGetCurrentLocation event, Emitter<LocationProviderState> emit) async {
    final lat = state.args?.position?.first;
    final lng = state.args?.position?.last;

    if (lat != null && lng != null) {
      final marker = Marker(markerId: const MarkerId('selected_location'), position: LatLng(lat, lng));

      emit(state.copyWith(markers: {marker}));
    }
  }
}
