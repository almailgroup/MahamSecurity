import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/location_provider/logic/location_provider_bloc.dart';

import 'logic/location_provider_event.dart';

class LocationProviderView extends StatelessWidget {
  const LocationProviderView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(create: (context) => LocationProviderBloc(), child: const _LocationProviderView());
  }
}

class _LocationProviderView extends StatefulWidget {
  const _LocationProviderView();

  @override
  State<_LocationProviderView> createState() => _LocationProviderViewState();
}

class _LocationProviderViewState extends State<_LocationProviderView> {
  @override
  Widget build(BuildContext context) {
    return GoogleMap(
      myLocationEnabled: true,
      // markers: state.markers ?? {},
      zoomControlsEnabled: false,
      mapType: MapType.normal,
      // style: state.mapStyle,
      initialCameraPosition: const CameraPosition(target: LatLng(21.27961615406417, 72.81334921961425), zoom: 16),
      // onTap: cubit.onPickLocation,
      onMapCreated: (controller) => context.read<LocationProviderBloc>().add(OnMapCreated()),
      gestureRecognizers: {const Factory<TapGestureRecognizer>(TapGestureRecognizer.new)},
    );
  }
}
