import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/ui/common/location_provider/logic/location_provider_bloc.dart';
import 'package:security_saas/src/presentation/ui/common/location_provider/logic/location_provider_state.dart';
import 'package:security_saas/src/presentation/ui/common/location_provider/widgets/widgets.dart';
import 'package:security_saas/src/utils/log.dart';

import 'logic/location_provider_event.dart';

class LocationProviderView extends StatelessWidget {
  const LocationProviderView({super.key, this.args});

  final LocationArgs? args;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => LocationProviderBloc(args: args)..add(OnGetCurrentLocation()),
      child: const _LocationProviderView(),
    );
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
    return Scaffold(
      appBar: const CustomAppBar(title: 'Location'),
      body: SafeArea(
        child: BlocBuilder<LocationProviderBloc, LocationProviderState>(
          builder: (context, state) {
            Log.debug('state.args?.position?.last==>${state.args?.position?.last}');
            return GoogleMap(
              myLocationEnabled: true,
              zoomGesturesEnabled: true,
              markers: state.markers ?? {},
              zoomControlsEnabled: false,
              mapType: MapType.normal,
              // style: state.mapStyle,
              initialCameraPosition: CameraPosition(
                target: LatLng(state.args?.position?.first ?? 0, state.args?.position?.last ?? 0),
                zoom: 16,
              ),
              // onTap: cubit.onPickLocation,
              onMapCreated: (controller) {
                context.read<LocationProviderBloc>().add(OnMapCreated());
                final lat = state.args?.position?.first;
                final lng = state.args?.position?.last;
                if (lat != null && lng != null) {
                  controller.animateCamera(CameraUpdate.newLatLng(LatLng(lat, lng)));
                }
              },
              gestureRecognizers: {const Factory<TapGestureRecognizer>(TapGestureRecognizer.new)},
            );
          },
        ),
      ),
    );
  }
}
