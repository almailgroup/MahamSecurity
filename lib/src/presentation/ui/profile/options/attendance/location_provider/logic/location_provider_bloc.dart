import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'location_provider_event.dart';
import 'location_provider_state.dart';

base class LocationProviderBloc extends BaseBloc<LocationProviderEvent, LocationProviderState> {
  LocationProviderBloc() : super(const LocationProviderState()) {
    on<OnMapCreated>(onGoogleMapCreated);
  }

  void onGoogleMapCreated(OnMapCreated event, Emitter<LocationProviderState> emit) {
    emit(state.copyWith(mapController: event.controller));
  }
}
