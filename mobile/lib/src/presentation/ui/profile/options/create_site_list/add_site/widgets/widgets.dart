import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/model/city_list_model.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/data/model/state_list_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/logic/add_site_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/logic/add_site_state.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/permission_delegate.dart';

enum AddSiteType {
  add('Add'),
  edit('Edit');

  final String? value;

  const AddSiteType(this.value);
}

class AddSiteArgs {
  final String? siteId;
  final String? moduleType;
  final String? name;
  final String? email;
  final String? mobile;
  final String? mobileCode;
  final String? password;
  final String? street;
  final String? city;
  final String? state;
  final String? country;
  final String? zipcode;
  final String? address;
  final String? countryId;
  final String? stateId;
  final String? cityId;
  final List<double>? coordinates;
  final double? radius;
  final String displayAddress;
  final LatLng? latLng;

  const AddSiteArgs({
    this.siteId,
    this.moduleType,
    this.name,
    this.email,
    this.mobile,
    this.mobileCode,
    this.password,
    this.street,
    this.city,
    this.state,
    this.country,
    this.zipcode,
    this.address,
    this.countryId,
    this.stateId,
    this.cityId,
    this.coordinates,
    this.radius,
    this.displayAddress = '',
    this.latLng,
  });

  Map<String, dynamic> toMap() {
    return {
      'siteId': siteId,
      'moduleType': moduleType,
      'name': name,
      'email': email,
      'mobile': mobile,
      'mobileCode': mobileCode,
      'password': password,
      'street': street,
      'city': city,
      'state': state,
      'country': country,
      'zipcode': zipcode,
      'address': address,
      'countryId': countryId,
      'stateId': stateId,
      'cityId': cityId,
      'coordinates': coordinates,
      'radius': radius,
      'displayAddress': displayAddress,
      'latLng': latLng,
    };
  }

  factory AddSiteArgs.fromMap(Map<String, dynamic> map) {
    return AddSiteArgs(
      siteId: map['siteId'] as String,
      moduleType: map['moduleType'] as String,
      name: map['name'] as String,
      email: map['email'] as String,
      mobile: map['mobile'] as String,
      mobileCode: map['mobileCode'] as String,
      password: map['password'] as String,
      street: map['street'] as String,
      city: map['city'] as String,
      state: map['state'] as String,
      country: map['country'] as String,
      zipcode: map['zipcode'] as String,
      address: map['address'] as String,
      countryId: map['countryId'] as String,
      stateId: map['stateId'] as String,
      cityId: map['cityId'] as String,
      coordinates: map['coordinates'] as List<double>,
      radius: map['radius'] as double?,
      displayAddress: map['displayAddress'] as String,
      latLng: map['latLng'] as LatLng,
    );
  }
}

class AddSiteForm extends StatefulWidget {
  final String name;
  final String email;
  final String mobile;
  final String password;
  final String address;
  final String country;
  final String state;
  final String city;
  final String radius;
  final String displayAddress;
  final LatLng? latLng;

  const AddSiteForm({
    super.key,
    required this.name,
    required this.email,
    required this.mobile,
    required this.address,
    required this.password,
    required this.country,
    required this.state,
    required this.city,
    required this.radius,
    required this.displayAddress,
    this.latLng,
  });

  @override
  State<AddSiteForm> createState() => _AddSiteFormState();
}

class _AddSiteFormState extends State<AddSiteForm> {
  late final TextEditingController _nameController;
  late final TextEditingController _emailController;
  late final TextEditingController _addressController;
  late final MobileNumberController _mobileController;
  late final TextEditingController _passwordController;
  late final TextEditingController _countryController;
  late final TextEditingController _stateController;
  late final TextEditingController _cityController;
  late final TextEditingController _radiusController;
  late final TextEditingController _fullAddressController;

  late final FocusNode _addressFocusNode;

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    _mobileController.dispose();
    _addressController.dispose();
    _passwordController.dispose();
    _countryController.dispose();
    _stateController.dispose();
    _cityController.dispose();
    _radiusController.dispose();
    _fullAddressController.dispose();
    super.dispose();
  }

  @override
  void initState() {
    final state = context.read<AddSiteCubit>().state;
    final isAdd = state.args?.moduleType == AddSiteType.add.value;
    _nameController = TextEditingController(text: isAdd ? '' : widget.name);
    _emailController = TextEditingController(text: isAdd ? '' : widget.email);
    _addressController = TextEditingController(text: isAdd ? '' : widget.address);
    _passwordController = TextEditingController(text: isAdd ? '' : widget.password);
    _countryController = TextEditingController(text: isAdd ? '' : widget.country);
    _stateController = TextEditingController(
      text: isAdd
          ? ''
          : widget.state.isEmpty
          ? 'This country has no state'
          : widget.state,
    );
    _cityController = TextEditingController(
      text: isAdd
          ? ''
          : widget.city.isEmpty
          ? 'This state has no city'
          : widget.city,
    );
    _radiusController = TextEditingController(text: isAdd ? '' : widget.radius);
    _fullAddressController = TextEditingController(text: isAdd ? '' : widget.displayAddress);
    String? countryCode;
    String? mobileNumber;
    final phoneNumber = state.args?.mobile;
    int spaceIndex = phoneNumber?.indexOf(' ') ?? 0;

    if (spaceIndex != -1) {
      countryCode = phoneNumber?.substring(1, spaceIndex);
      mobileNumber = phoneNumber?.substring(spaceIndex + 1);
    }

    final country = CountryPickerHelper.getCountryByPhoneCode(countryCode ?? '');

    _mobileController = MobileNumberController(
      text: !isAdd ? mobileNumber : state.mobile.value,
      isoCode: country?.iso3Code ?? '',
    );

    _addressFocusNode = FocusNode();
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return AutofillGroup(
      child: Padding(
        padding: PaddingValue.large,
        child: Column(
          children: [
            InputFieldDecoration(
              labelText: l10n.siteName,
              child: BlocSelector<AddSiteCubit, AddSiteState, ExtraTextInput>(
                selector: (state) => state.name,
                builder: (context, name) {
                  return CommonTextField(
                    controller: _nameController,
                    hintText: l10n.pleaseEnterSiteName,
                    onChanged: (value) => context.read<AddSiteCubit>().onNameChanged(value),
                    errorText: name.displayError?.getErrorMessage(context),
                  );
                },
              ),
            ),
            const Gap(Spacing.medium),
            InputFieldDecoration(
              labelText: l10n.siteEmailAddress,
              child: BlocSelector<AddSiteCubit, AddSiteState, EmailAddressInput>(
                selector: (state) => state.email,
                builder: (context, description) {
                  return CommonTextField(
                    controller: _emailController,
                    hintText: l10n.pleaseEnterSiteEmailAddress,
                    onChanged: (value) => context.read<AddSiteCubit>().onEmailChanged(value),
                    errorText: description.displayError?.getErrorMessage(context),
                  );
                },
              ),
            ),
            const Gap(Spacing.medium),
            BlocSelector<AddSiteCubit, AddSiteState, MobileInput>(
              selector: (state) => state.mobile,
              builder: (context, date) {
                return MobileNumberField(
                  isMobileField: true,
                  label: l10n.siteMobileNumber,
                  controller: _mobileController,
                  hintText: l10n.pleaseEnterSiteMobileNumber,
                  labelText: l10n.siteMobileNumber,
                  errorText: date.displayError?.getErrorMessage(context),
                  onChanged: (value) =>
                      context.read<AddSiteCubit>().onMobileChanged(value, _mobileController.country.phoneDetail),
                  keyboardType: TextInputType.number,
                  inputFormatter: [FilteringTextInputFormatter.digitsOnly],
                );
              },
            ),
            if (context.read<AddSiteCubit>().state.args?.moduleType == AddSiteType.add.value) ...[
              const Gap(Spacing.medium),
              InputFieldDecoration(
                labelText: l10n.password,
                child: BlocSelector<AddSiteCubit, AddSiteState, PasswordInput>(
                  selector: (state) => state.password,
                  builder: (context, description) {
                    return PasswordTextField(
                      controller: _passwordController,
                      hintText: l10n.pleaseEnterPassword,
                      onChanged: (value) => context.read<AddSiteCubit>().onPasswordChanged(value),
                      errorText: description.displayError?.getErrorMessage(context),
                      onEditingComplete: () => _addressFocusNode.requestFocus(),
                    );
                  },
                ),
              ),
            ],
            const Gap(Spacing.medium),
            InputFieldDecoration(
              labelText: l10n.addressLabel,
              child: BlocSelector<AddSiteCubit, AddSiteState, ExtraInput>(
                selector: (state) => state.address,
                builder: (context, description) {
                  return CommonTextField(
                    controller: _addressController,
                    hintText: l10n.pleaseEnterAddress,
                    onChanged: (value) => context.read<AddSiteCubit>().onAddressChanged(value),
                    errorText: description.getErrorMessage(context),
                    focusNode: _addressFocusNode,
                    // suffixIcon: const SvgImageFromAsset(SvgIcons.icnLocation),
                  );
                },
              ),
            ),
            const Gap(Spacing.medium),
            InputFieldDecoration(
              labelText: l10n.country,
              child:
                  BlocSelector<AddSiteCubit, AddSiteState, ({ExtraInput countryValue, List<CountryModel> countryList})>(
                    selector: (state) => (countryValue: state.country, countryList: state.countryList),
                    builder: (context, value) {
                      final countryValue = value.countryValue;
                      final countryList = value.countryList;
                      final items = countryList.map((e) => e.name ?? '').toList();
                      return CommonTextField(
                        controller: _countryController,
                        readOnly: true,
                        hintText: l10n.pleaseSelectCountry,
                        onTap: () async {
                          context
                              .push(
                                '${context.currentPath}/common-list',
                                extra: CommonListArgs(
                                  data: items,
                                  title: l10n.countryList,
                                  selectedItem: countryValue.value,
                                ),
                              )
                              .then((value) async {
                                if (value != null) {
                                  if (context.mounted) {
                                    context.read<AddSiteCubit>().onCountryChanged(value.toString());

                                    ///setting the state variable guardCountry
                                    _countryController.text = value.toString();

                                    ///setting the controller text
                                    context.read<AddSiteCubit>().onCountryChangeClearData();

                                    ///clearing the city and the state list as country changed
                                    if (_stateController.text.isNotEmpty || _cityController.text.isNotEmpty) {
                                      _stateController.clear();
                                      _cityController.clear();
                                    }

                                    ///clearing the controllers for it to be empty after country change
                                    final stateEmpty = await context.read<AddSiteCubit>().getStateList(
                                      value.toString(),
                                    );
                                    if (stateEmpty) {
                                      _stateController.text = 'This country has no state';
                                      _cityController.text = 'This state has no city';
                                    }

                                    ///state api to be called after country selected
                                  }
                                }
                              });
                        },
                        textInputAction: TextInputAction.next,
                        onChanged: (value) => context.read<AddSiteCubit>().onCountryChanged(value),
                      );
                    },
                  ),
            ),
            const Gap(Spacing.medium),
            InputFieldDecoration(
              labelText: l10n.state,
              child: IgnorePointer(
                ignoring:
                    context.read<AddSiteCubit>().state.stateList.isEmpty &&
                    context.read<AddSiteCubit>().state.countryList.isNotEmpty,
                child: BlocSelector<AddSiteCubit, AddSiteState, ({ExtraInput stateValue, List<StateModel> stateList})>(
                  selector: (state) => (stateValue: state.state, stateList: state.stateList),
                  builder: (context, value) {
                    final stateValue = value.stateValue;
                    final stateList = value.stateList;
                    final items = stateList.map((e) => e.name ?? '').toList();
                    return CommonTextField(
                      controller: _stateController,
                      readOnly: true,
                      hintText: l10n.pleaseSelectState,
                      onTap: () async {
                        context
                            .push(
                              '${context.currentPath}/common-list',
                              extra: CommonListArgs(
                                data: items,
                                title: AppLocalizations.of(context).stateList,
                                selectedItem: stateValue.value,
                              ),
                            )
                            .then((value) async {
                              if (value != null) {
                                if (context.mounted) {
                                  context.read<AddSiteCubit>().onStateChanged(value.toString());
                                  _stateController.text = value.toString();
                                  context.read<AddSiteCubit>().onStateChangeClearData();
                                  if (_cityController.text.isNotEmpty) {
                                    _cityController.clear();
                                  }

                                  bool cityEmpty = await context.read<AddSiteCubit>().getCityList(value.toString());
                                  if (cityEmpty) {
                                    _cityController.text = l10n.thisStateHasNoCity;
                                  }
                                }
                              }
                            });
                      },
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<AddSiteCubit>().onStateChanged(value),
                    );
                  },
                ),
              ),
            ),
            const Gap(Spacing.medium),
            InputFieldDecoration(
              labelText: l10n.city,
              child: IgnorePointer(
                ignoring:
                    context.read<AddSiteCubit>().state.stateList.isEmpty &&
                    context.read<AddSiteCubit>().state.countryList.isNotEmpty,
                child:
                    BlocSelector<
                      AddSiteCubit,
                      AddSiteState,
                      ({ExtraInput cityValue, List<CityModel> cityList, ExtraInput stateValue})
                    >(
                      selector: (state) => (cityValue: state.city, cityList: state.cityList, stateValue: state.state),
                      builder: (context, value) {
                        final cityValue = value.cityValue;
                        final cityList = value.cityList;
                        final stateValue = value.stateValue;

                        final items = cityList.map((e) => e.name ?? '').toList();
                        return CommonTextField(
                          controller: _cityController,
                          readOnly: true,
                          hintText: l10n.pleaseSelectCity,
                          onTap: () async {
                            if (stateValue.value.isEmpty) {
                              showErrorMessage(context: context, content: l10n.pleaseSelectStateFirst);
                              return;
                            }
                            context
                                .push(
                                  '${context.currentPath}/common-list',
                                  extra: CommonListArgs(
                                    data: items,
                                    title: l10n.cityList,
                                    selectedItem: cityValue.value,
                                  ),
                                )
                                .then((value) {
                                  if (value != null) {
                                    if (context.mounted) {
                                      context.read<AddSiteCubit>().onCityChanged(value.toString());
                                      _cityController.text = value.toString();
                                    }
                                  }
                                });
                          },
                          textInputAction: TextInputAction.next,
                          onChanged: (value) => context.read<AddSiteCubit>().onCountryChanged(value),
                        );
                      },
                    ),
              ),
            ),
            const Gap(Spacing.medium),
            InputFieldDecoration(
              labelText: l10n.location,
              child: CommonTextField(
                onTap: () {
                  locationPermission(context, () {
                    context.push('${context.currentPath}/location-view').then((value) {
                      if (value != null && value is Map<String, dynamic>) {
                        final data = value;
                        final String fullAddress = data['fullAddress'].toString();
                        final double lat = (data['latitude'] as num).toDouble();
                        final double lng = (data['longitude'] as num).toDouble();
                        if (context.mounted) {
                          _fullAddressController.text = fullAddress;
                          context.read<AddSiteCubit>().onLocationChanged(fullAddress, LatLng(lat, lng));
                        }
                      }
                    });
                  });
                },
                readOnly: true,
                textInputAction: TextInputAction.next,
                fillColor: context.colorScheme.surfaceContainerHighest,
                controller: _fullAddressController,
                hintText: l10n.pleaseSelectLocation,
                suffixIcon: IconButton(
                  onPressed: () {
                    locationPermission(context, () {
                      context.push('${context.currentPath}/location-view').then((value) {
                        if (value != null && value is Map<String, dynamic>) {
                          final data = value;
                          final String fullAddress = data['fullAddress'].toString();
                          final double lat = (data['latitude'] as num).toDouble();
                          final double lng = (data['longitude'] as num).toDouble();
                          if (context.mounted) {
                            _fullAddressController.text = fullAddress;
                            context.read<AddSiteCubit>().onLocationChanged(fullAddress, LatLng(lat, lng));
                          }
                        }
                      });
                    });
                  },
                  icon: SvgImageFromAsset(SvgIcons.icnLocation, color: context.colorScheme.onSurfaceVariant),
                ),
              ),
            ),

            const Gap(Spacing.medium),
            InputFieldDecoration(
              labelText: l10n.allowedRadiusLabel,
              child: BlocSelector<AddSiteCubit, AddSiteState, RadiusInput>(
                selector: (state) => state.radius,
                builder: (context, radius) {
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      CommonTextField(
                        controller: _radiusController,
                        hintText: l10n.enterKilometers,
                        keyboardType: const TextInputType.numberWithOptions(decimal: true),
                        onChanged: (value) => context.read<AddSiteCubit>().onRadiusChanged(value),
                        errorText: radius.displayError?.getErrorMessage(context),
                        textInputAction: TextInputAction.done,
                      ),
                      const Gap(Spacing.small),
                      Text(
                        l10n.radiusDistanceDescription,
                        style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurfaceVariant),
                      ),
                    ],
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}

Future<void> locationPermission(BuildContext context, VoidCallback onTap) async {
  final permissionDelegate = LocationPermissionDelegate(context);
  bool hasPermission = await permissionDelegate.hasPermission;
  if (!hasPermission) {
    permissionDelegate.showPermissionDeniedAlert();
    return;
  }
  if (hasPermission) onTap.call();
}
