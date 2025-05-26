import 'package:country_picker/country_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/city_list_model.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/data/model/state_list_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_drop_down.dart';
import 'package:security_saas/src/presentation/components/common_input_field.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/mobile_number_field.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/logic/add_site_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/logic/add_site_state.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/form_inputs/mobile.dart';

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
    );
  }
}

class AddSiteForm extends StatefulWidget {
  final String name;
  final String email;
  final String mobile;
  final String password;
  final String address;

  const AddSiteForm({
    super.key,
    required this.name,
    required this.email,
    required this.mobile,
    required this.address,
    required this.password,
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

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    _mobileController.dispose();
    _addressController.dispose();
    _passwordController.dispose();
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
    String? countryCode;
    String? mobileNumber;
    final phoneNumber = widget.mobile;
    int spaceIndex = phoneNumber.indexOf(' ');

    if (spaceIndex != -1) {
      countryCode = phoneNumber.substring(1, spaceIndex);
      mobileNumber = phoneNumber.substring(spaceIndex + 1);
    }

    final country = CountryPickerHelper.getCountryByPhoneCode(countryCode ?? '');

    _mobileController = MobileNumberController(
      text: !isAdd ? mobileNumber : state.mobile.value,
      isoCode: country?.iso3Code ?? '',
    );
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return AutofillGroup(
      child: Column(
        children: [
          BlocSelector<AddSiteCubit, AddSiteState, UserNameInput>(
            selector: (state) => state.name,
            builder: (context, name) {
              return CommonTextField(
                controller: _nameController,
                hintText: 'Please enter full name',
                inputFieldLabel: 'Full Name',
                onChanged: (value) => context.read<AddSiteCubit>().onNameChanged(value),
                errorText: name.displayError?.getErrorMessage(context),
              );
            },
          ),
          const Gap(Spacing.medium),
          BlocSelector<AddSiteCubit, AddSiteState, EmailAddressInput>(
            selector: (state) => state.email,
            builder: (context, description) {
              return CommonTextField(
                controller: _emailController,
                hintText: l10n.pleaseEnterEmailAddress,
                inputFieldLabel: l10n.emailAddress,
                onChanged: (value) => context.read<AddSiteCubit>().onEmailChanged(value),
                errorText: description.displayError?.getErrorMessage(context),
              );
            },
          ),
          const Gap(Spacing.medium),
          BlocSelector<AddSiteCubit, AddSiteState, MobileInput>(
            selector: (state) => state.mobile,
            builder: (context, date) {
              return MobileNumberField(
                isMobileField: true,
                label: context.localizations.mobileNumber,
                controller: _mobileController,
                hintText: l10n.pleaseEnterMobileNumber,
                labelText: l10n.mobileNumber,
                errorText: date.displayError?.getErrorMessage(context),
                onChanged:
                    (value) =>
                        context.read<AddSiteCubit>().onMobileChanged(value, _mobileController.country.phoneDetail),
                keyboardType: TextInputType.number,
                inputFormatter: [FilteringTextInputFormatter.digitsOnly],
              );
            },
          ),
          const Gap(Spacing.medium),
          BlocSelector<AddSiteCubit, AddSiteState, PasswordInput>(
            selector: (state) => state.password,
            builder: (context, description) {
              return CommonTextField(
                controller: _passwordController,
                hintText: 'Please enter password',
                inputFieldLabel: 'Password',
                onChanged: (value) => context.read<AddSiteCubit>().onPasswordChanged(value),
                errorText: description.displayError?.getErrorMessage(context),
              );
            },
          ),
          const Gap(Spacing.medium),
          BlocSelector<AddSiteCubit, AddSiteState, ExtraInput>(
            selector: (state) => state.address,
            builder: (context, description) {
              return CommonTextField(
                controller: _addressController,
                hintText: 'Please enter address',
                inputFieldLabel: 'Address',
                onChanged: (value) => context.read<AddSiteCubit>().onAddressChanged(value),
                errorText: description.displayError?.getErrorMessage(context),
                // suffixIcon: const SvgImageFromAsset(SvgIcons.icnLocation),
              );
            },
          ),
          const Gap(Spacing.medium),
          BlocSelector<AddSiteCubit, AddSiteState, ({ExtraInput countryValue, List<CountryModel> countryList})>(
            selector: (state) => (countryValue: state.country, countryList: state.countryList),
            builder: (context, value) {
              final countryValue = value.countryValue;
              final countryList = value.countryList;
              final items = countryList.map((e) => e.name ?? '').toList();
              return CustomDropDown(
                key: ValueKey(items.length),
                labelText: 'Country',
                items: items,
                value: countryValue.value,
                onChanged: (value) {
                  context.read<AddSiteCubit>().onCountryChanged(value ?? '');
                  context.read<AddSiteCubit>().onCountyChange();
                  context.read<AddSiteCubit>().getStateList(value ?? '');
                },
                hintText: 'Please select country',
              );
            },
          ),
          const Gap(Spacing.medium),
          BlocSelector<AddSiteCubit, AddSiteState, ({ExtraInput stateValue, List<StateModel> stateList})>(
            selector: (state) => (stateValue: state.state, stateList: state.stateList),
            builder: (context, value) {
              final stateValue = value.stateValue;
              final stateList = value.stateList;
              final items = stateList.map((e) => e.name ?? '').toList();
              return CustomDropDown(
                key: ValueKey(items.length),
                labelText: 'State',
                items: items,
                value: stateValue.value,
                onChanged: (value) {
                  context.read<AddSiteCubit>().onStateChanged(value ?? '');
                  context.read<AddSiteCubit>().getCityList(value ?? '');
                },
                hintText: 'Please select state',
              );
            },
          ),
          const Gap(Spacing.medium),
          BlocSelector<AddSiteCubit, AddSiteState, ({ExtraInput cityValue, List<CityModel> cityList})>(
            selector: (state) => (cityValue: state.city, cityList: state.cityList),
            builder: (context, value) {
              final cityValue = value.cityValue;
              final cityList = value.cityList;
              final items = cityList.map((e) => e.name ?? '').toList();
              return CustomDropDown(
                key: ValueKey(items.length),
                labelText: 'City',
                items: items,
                value: cityValue.value,
                onChanged: (value) {
                  context.read<AddSiteCubit>().onCityChanged(value ?? '');
                },
                hintText: 'Please select city',
              );
            },
          ),
        ],
      ),
    );
  }
}

Map<String, String> splitPhoneNumber(String input) {
  // Remove the '+' and split by space
  List<String> parts = input.replaceAll('+', '').split(' ');

  if (parts.length == 2) {
    return {'countryCode': parts[0], 'phoneNumber': parts[1]};
  } else {
    throw const FormatException('Invalid phone number format. Expected format: +<countryCode> <number>');
  }
}
