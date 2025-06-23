import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:google_places_flutter/google_places_flutter.dart';
import 'package:google_places_flutter/model/place_type.dart';
import 'package:pointer_interceptor/pointer_interceptor.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/location_provider/location_provider_cubit.dart';
import 'package:security_saas/src/presentation/logic/location_provider/location_provider_state.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/resources/screen_layout.dart';
import 'package:security_saas/src/utils/constants.dart';

class LocationView extends StatelessWidget {
  const LocationView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) {
        return LocationCubit();
      },
      child: const _LocationView(),
    );
  }
}

class _LocationView extends StatefulWidget {
  const _LocationView();

  @override
  State<_LocationView> createState() => _LocationViewState();
}

class _LocationViewState extends State<_LocationView> {
  @override
  Widget build(BuildContext context) {
    final cubit = context.read<LocationCubit>();
    final screenLayout = ScreenLayout.of(context);
    return SafeArea(
      maintainBottomViewPadding: false,
      bottom: true,
      right: false,
      top: false,
      left: false,
      child: Scaffold(
        appBar: CustomAppBar(title: AppLocalizations.of(context).selectLocation),
        body: BlocBuilder<LocationCubit, LocationState>(
          builder: (_, state) {
            if (state.latLong != null) {
              return Stack(
                children: [
                  GoogleMap(
                    myLocationEnabled: true,
                    markers: state.markers ?? {},
                    zoomControlsEnabled: false,
                    mapType: MapType.normal,
                    initialCameraPosition: CameraPosition(
                      target: LatLng(state.latLong!.latitude, state.latLong!.longitude),
                      zoom: 16,
                    ),
                    onTap: cubit.onPickLocation,
                    onMapCreated: cubit.onGoogleMapCreated,
                    gestureRecognizers: const {
                      Factory<TapGestureRecognizer>(TapGestureRecognizer.new), // Enable tapping
                    },
                  ),
                  Positioned(
                    bottom: 20,
                    left: 20,
                    right: 20,
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        ValueListenableBuilder(
                          valueListenable: state.searchEventController,
                          builder: (context, value, child) {
                            return Visibility(
                              visible: value.text.isNotEmpty,
                              replacement: Card(
                                child: Padding(
                                  padding: const EdgeInsets.all(Spacing.medium),
                                  child: Text(state.fullAddress),
                                ),
                              ),
                              child: const SizedBox.shrink(),
                            );
                          },
                        ),
                        Visibility(
                          visible:
                              ((state.markers?.isNotEmpty ?? false) && state.searchEventController.text.isNotEmpty),
                          child: Card(
                            child: Padding(
                              padding: const EdgeInsets.all(Spacing.medium),
                              child: Text(state.fullAddress),
                            ),
                          ),
                        ),
                        const Gap(Spacing.normal),
                        PointerInterceptor(
                          child: ElevatedButton(
                            style: ElevatedButtonPrimaryStyle(context),
                            onPressed: () {
                              state.streetNameCtr.clear();
                              showModalBottomSheet<void>(
                                context: context,
                                backgroundColor: context.colorScheme.surfaceContainerHighest,
                                useSafeArea: true,
                                isScrollControlled: true,
                                builder: (dialogCtx) {
                                  return BlocProvider.value(
                                    value: cubit,
                                    child: const Padding(
                                      padding: EdgeInsets.only(bottom: Spacing.large),
                                      child: _MoreLocationView(),
                                    ),
                                  );
                                },
                              );
                            },
                            child: Text(AppLocalizations.of(context).addMoreLocationDetails),
                          ),
                        ),
                      ],
                    ),
                  ),
                  Positioned(
                    top: screenLayout.isLarge ? 70 : Spacing.normal,
                    left: screenLayout.isLarge ? 70 : Spacing.large,
                    bottom: 0,
                    right: screenLayout.isLarge ? 0 : Spacing.large,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        PointerInterceptor(
                          child: Container(
                            constraints: const BoxConstraints(maxWidth: 400),
                            child: GooglePlaceAutoCompleteTextField(
                              textEditingController: state.searchEventController,
                              googleAPIKey: AppConstants.googleMapKey,
                              isLatLngRequired: true,
                              isCrossBtnShown: false,
                              itemClick: (prediction) async {
                                await cubit.jumpToLocation(prediction.description ?? '');
                              },
                              itemBuilder: (context, index, prediction) {
                                return Container(
                                  padding: const EdgeInsets.all(10),
                                  child: Row(
                                    children: [
                                      const Icon(Icons.location_on),
                                      const SizedBox(width: 7),
                                      Expanded(child: Text(prediction.description ?? '')),
                                    ],
                                  ),
                                );
                              },
                              seperatedBuilder: const Divider(),
                              placeType: PlaceType.geocode,
                              debounceTime: 300,
                              inputDecoration: InputDecoration(
                                hintText: AppLocalizations.of(context).searchLocation,
                                fillColor: context.colorScheme.surfaceContainerHighest,
                                border: const OutlineInputBorder(
                                  borderRadius: ShapeBorderRadius.small,
                                  borderSide: BorderSide(),
                                ),
                                suffixIcon: IconButton(
                                  onPressed: cubit.clearController,
                                  padding: EdgeInsets.zero,
                                  icon: const Icon(Icons.close),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              );
            }
            // return const LoadingDialog(canPop: true);
            return const SizedBox();
          },
        ),
      ),
    );
  }
}

class _MoreLocationView extends StatelessWidget {
  const _MoreLocationView();

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final state = context.watch<LocationCubit>().state;
    return SafeArea(
      child: PointerInterceptor(
        child: ValueListenableBuilder(
          valueListenable: state.streetNameCtr,
          builder:
              (_, value, child) => ListView(
                padding: PaddingValue.large,
                shrinkWrap: true,
                children: [
                  Row(
                    children: [
                      SvgImageFromAsset(SvgIcons.location, color: colorScheme.primary),
                      const Gap(Spacing.small),
                      Text(state.fullAddress.split(',').first, style: textTheme.titleLarge),
                    ],
                  ),
                  const Gap(Spacing.small),
                  Text(state.fullAddress),
                  const Gap(Spacing.large),
                  CommonTextField(
                    controller: state.streetNameCtr,
                    hintText: 'Additional information about location...',
                    textInputAction: TextInputAction.done,
                    fillColor: colorScheme.onSurfaceVariant.withValues(alpha: 0.1),
                    suffixIcon: SvgImageFromAsset(
                      SvgIcons.location,
                      color: colorScheme.onSurfaceVariant,
                      fit: BoxFit.scaleDown,
                    ),
                  ),
                  const Gap(Spacing.xxxLarge),
                  ElevatedButton(
                    onPressed: () {
                      context.pop();
                      context.pop({
                        'fullAddress':
                            state.streetNameCtr.text.isEmpty
                                ? state.fullAddress
                                : '${state.streetNameCtr.text}, ${state.fullAddress}',
                        'latitude': state.latLong?.latitude,
                        'longitude': state.latLong?.longitude,
                        'streetName': state.streetNameCtr.text,
                      });
                    },
                    child: const Text('Save'),
                  ),
                  // Gap(context.bottomPadding),
                ],
              ),
        ),
      ),
    );
  }
}
