import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_input_field.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/mobile_number_field.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/logic/add_site_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/logic/add_site_state.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/form_inputs/mobile.dart';

import '../../../../../../../utils/form_inputs/extra_field.dart';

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
  final String? password;
  final String? street;
  final String? city;
  final String? state;
  final String? country;
  final String? zipcode;
  final String? address;
  final String? countryId;
  final List<double>? coordinates;

  const AddSiteArgs({
    this.siteId,
    this.moduleType,
    this.name,
    this.email,
    this.mobile,
    this.password,
    this.street,
    this.city,
    this.state,
    this.country,
    this.zipcode,
    this.address,
    this.countryId,
    this.coordinates,
  });

  Map<String, dynamic> toMap() {
    return {
      'siteId': siteId,
      'moduleType': moduleType,
      'name': name,
      'email': email,
      'mobile': mobile,
      'password': password,
      'street': street,
      'city': city,
      'state': state,
      'country': country,
      'zipcode': zipcode,
      'address': address,
      'countryId': countryId,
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
      password: map['password'] as String,
      street: map['street'] as String,
      city: map['city'] as String,
      state: map['state'] as String,
      country: map['country'] as String,
      zipcode: map['zipcode'] as String,
      address: map['address'] as String,
      countryId: map['countryId'] as String,
      coordinates: map['coordinates'] as List<double>,
    );
  }
}

// class AddSiteForm extends StatelessWidget {
//   const AddSiteForm({super.key});
//
//   @override
//   Widget build(BuildContext context) {
//     return Column(
//       children: [
//         CommonTextField(controller: TextEditingController(), inputFieldLabel: 'Name', hintText: 'Please enter name'),
//         const Gap(Spacing.large),
//         CommonTextField(controller: TextEditingController(), inputFieldLabel: 'Email', hintText: 'Please enter email'),
//       ],
//     );
//   }
// }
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
    _nameController = TextEditingController(text: state.args?.moduleType == AddSiteType.add.value ? '' : widget.name);
    _emailController = TextEditingController(text: state.args?.moduleType == AddSiteType.add.value ? '' : widget.email);
    _mobileController = MobileNumberController(
      text: state.args?.moduleType == AddSiteType.add.value ? '' : widget.mobile,
      isoCode: 'IND',
    );
    _addressController = TextEditingController(
      text: state.args?.moduleType == AddSiteType.add.value ? '' : widget.address,
    );
    _passwordController = TextEditingController(
      text: state.args?.moduleType == AddSiteType.add.value ? '' : widget.password,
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
            builder: (context, title) {
              return CommonTextField(
                controller: _nameController,
                hintText: l10n.pleaseEnterTitle,
                inputFieldLabel: 'Name',
                onChanged: (value) => context.read<AddSiteCubit>().onNameChanged(value),
                errorText: title.displayError?.getErrorMessage(context),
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
                hintText: 'Please select address',
                inputFieldLabel: 'Address',
                onChanged: (value) => context.read<AddSiteCubit>().onAddressChanged(value),
                errorText: description.displayError?.getErrorMessage(context),
                suffixIcon: const SvgImageFromAsset(SvgIcons.icnLocation),
              );
            },
          ),
        ],
      ),
    );
  }
}
