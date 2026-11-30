import 'package:common_extensions/common_extensions.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/model/city_list_model.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/data/model/state_list_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

import '../logic/company_settings_cubit.dart';
import '../logic/company_settings_state.dart';

class CompanySettingsForm extends StatefulWidget {
  final String name;
  final String zipCode;
  final String address;
  final String country;
  final String state;
  final String city;
  final String timezone;

  const CompanySettingsForm({
    super.key,
    required this.name,
    required this.address,
    required this.zipCode,
    required this.country,
    required this.state,
    required this.city,
    required this.timezone,
  });

  @override
  State<CompanySettingsForm> createState() => _AddSiteFormState();
}

class _AddSiteFormState extends State<CompanySettingsForm> {
  late final TextEditingController _nameController;
  late final TextEditingController _addressController;
  late final TextEditingController _countryController;
  late final TextEditingController _stateController;
  late final TextEditingController _cityController;
  late final TextEditingController _zipcodeController;
  late final TextEditingController _timezoneController;

  @override
  void dispose() {
    _nameController.dispose();
    _addressController.dispose();
    _zipcodeController.dispose();
    _countryController.dispose();
    _stateController.dispose();
    _cityController.dispose();
    _timezoneController.dispose();
    super.dispose();
  }

  @override
  void initState() {
    final cubit = context.read<CompanySettingsCubit>();
    _nameController = TextEditingController();
    _addressController = TextEditingController();
    _zipcodeController = TextEditingController();
    _countryController = TextEditingController();
    _stateController = TextEditingController();
    _cityController = TextEditingController();
    _timezoneController = TextEditingController();

    WidgetsBinding.instance.addPostFrameCallback((_) {
      cubit.getCompanyProfile().then((value) {
        Future.wait([cubit.getCountryList()]);
        if (cubit.state.name.value.isNotEmpty) {
          _nameController.text = cubit.state.name.value;
        }
        if (cubit.state.address.value.isNotEmpty) {
          _addressController.text = cubit.state.address.value;
        }
        if (cubit.state.zipCode.value.isNotEmpty) {
          _zipcodeController.text = cubit.state.zipCode.value;
        }
        if (cubit.state.country.value.isNotEmpty) {
          _countryController.text = cubit.state.country.value;
        }
        if (cubit.state.state.value.isNotEmpty) {
          _stateController.text = cubit.state.state.value;
        }
        if (cubit.state.city.value.isNotEmpty) {
          _cityController.text = cubit.state.city.value;
        }
        if (cubit.state.timezone.value.isNotEmpty) {
          _timezoneController.text = cubit.state.timezone.value;
        }
      });
    });

    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return AutofillGroup(
      child: Column(
        children: [
          InputFieldDecoration(
            labelText: l10n.companyName,
            child: BlocSelector<CompanySettingsCubit, CompanySettingsState, ExtraTextInput>(
              selector: (state) => state.name,
              builder: (context, name) {
                return CommonTextField(
                  controller: _nameController,
                  hintText: l10n.pleaseEnterCompanyName,
                  onChanged: (value) => context.read<CompanySettingsCubit>().onNameChanged(value),
                  errorText: name.displayError?.getErrorMessage(context),
                );
              },
            ),
          ),

          const Gap(Spacing.medium),
          InputFieldDecoration(
            labelText: l10n.addressLabel,
            child: BlocSelector<CompanySettingsCubit, CompanySettingsState, ExtraInput>(
              selector: (state) => state.address,
              builder: (context, address) {
                return CommonTextField(
                  controller: _addressController,
                  hintText: l10n.pleaseEnterAddress,
                  onChanged: (value) => context.read<CompanySettingsCubit>().onAddressChanged(value),
                  errorText: address.getErrorMessage(context),
                  // suffixIcon: const SvgImageFromAsset(SvgIcons.icnLocation),
                );
              },
            ),
          ),

          const Gap(Spacing.medium),

          InputFieldDecoration(
            labelText: l10n.country,
            child:
                BlocSelector<
                  CompanySettingsCubit,
                  CompanySettingsState,
                  ({ExtraInput countryValue, List<CountryModel> countryList})
                >(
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
                                  context.read<CompanySettingsCubit>().onCountryChanged(value.toString());

                                  ///setting the state variable guardCountry
                                  _countryController.text = value.toString();

                                  ///setting the controller text
                                  context.read<CompanySettingsCubit>().onCountryChangeClearData();

                                  ///clearing the city and the state list as country changed
                                  if (_stateController.text.isNotEmpty || _cityController.text.isNotEmpty) {
                                    _stateController.clear();
                                    _cityController.clear();
                                  }

                                  ///clearing the controllers for it to be empty after country change
                                  final stateEmpty = await context.read<CompanySettingsCubit>().getStateList(
                                    value.toString(),
                                    isLoading: true,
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
                      onChanged: (value) => context.read<CompanySettingsCubit>().onCountryChanged(value),
                    );
                  },
                ),
          ),
          const Gap(Spacing.medium),
          InputFieldDecoration(
            labelText: l10n.state,
            child: IgnorePointer(
              ignoring:
                  context.read<CompanySettingsCubit>().state.stateList.isEmpty &&
                  context.read<CompanySettingsCubit>().state.countryList.isNotEmpty,
              child:
                  BlocSelector<
                    CompanySettingsCubit,
                    CompanySettingsState,
                    ({ExtraInput stateValue, List<StateModel> stateList})
                  >(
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
                                    context.read<CompanySettingsCubit>().onStateChanged(value.toString());
                                    _stateController.text = value.toString();
                                    context.read<CompanySettingsCubit>().onStateChangeClearData();
                                    if (_cityController.text.isNotEmpty) {
                                      _cityController.clear();
                                    }

                                    bool cityEmpty = await context.read<CompanySettingsCubit>().getCityList(
                                      value.toString(),
                                      isLoading: true,
                                    );
                                    if (cityEmpty) {
                                      _cityController.text = 'This state has no city';
                                    }
                                  }
                                }
                              });
                        },
                        textInputAction: TextInputAction.next,
                        onChanged: (value) => context.read<CompanySettingsCubit>().onStateChanged(value),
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
                  context.read<CompanySettingsCubit>().state.stateList.isEmpty &&
                  context.read<CompanySettingsCubit>().state.countryList.isNotEmpty,
              child:
                  BlocSelector<
                    CompanySettingsCubit,
                    CompanySettingsState,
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
                                extra: CommonListArgs(data: items, title: l10n.cityList, selectedItem: cityValue.value),
                              )
                              .then((value) {
                                if (value != null) {
                                  if (context.mounted) {
                                    context.read<CompanySettingsCubit>().onCityChanged(value.toString());
                                    _cityController.text = value.toString();
                                  }
                                }
                              });
                        },
                        textInputAction: TextInputAction.next,
                        onChanged: (value) => context.read<CompanySettingsCubit>().onCountryChanged(value),
                      );
                    },
                  ),
            ),
          ),
          const Gap(Spacing.medium),
          InputFieldDecoration(
            labelText: l10n.zipCode,
            child: BlocSelector<CompanySettingsCubit, CompanySettingsState, ExtraInput>(
              selector: (state) => state.zipCode,
              builder: (context, zipCode) {
                return CommonTextField(
                  controller: _zipcodeController,
                  hintText: l10n.pleaseEnterZipcode,
                  onChanged: (value) => context.read<CompanySettingsCubit>().onZipCodeChanged(value),
                  errorText: zipCode.getErrorMessage(context),
                  textInputAction: TextInputAction.done,
                );
              },
            ),
          ),
          const Gap(Spacing.medium),
          InputFieldDecoration(
            labelText: l10n.timezone,
            child: BlocSelector<CompanySettingsCubit, CompanySettingsState, ExtraInput>(
              selector: (state) => state.timezone,
              builder: (context, timezone) {
                return CommonTextField(
                  controller: _timezoneController,
                  readOnly: true,
                  hintText: l10n.pleaseSelectTimezone,
                  onChanged: (value) => context.read<CompanySettingsCubit>().onTimezoneChanged(value),
                  errorText: timezone.getErrorMessage(context),
                );
              },
            ),
          ),
          const Gap(Spacing.medium),
          BlocSelector<CompanySettingsCubit, CompanySettingsState, dynamic>(
            selector: (state) => state.selectImage,
            builder: (context, state) {
              return InputFieldDecoration(
                labelText: l10n.companyLogo,
                child: (state != null && state != '')
                    ? BuildFileGrid(
                        onDocumentTap: (filePath) {
                          context.push('${context.currentPath}/document-view', extra: filePath);
                        },
                        onRemoveFile: (index) {
                          context.read<CompanySettingsCubit>().removeFile(index);
                        },
                        selectImageList: [state],
                        onAddMoreDocuments: () {},
                        showUploadFileButton: false,
                      )
                    : CommonTextField(
                        controller: TextEditingController(),
                        readOnly: true,
                        hintText: l10n.uploadDocuments,
                        suffixIcon: SvgImageFromAsset(
                          SvgIcons.icnUploadImage,
                          color: context.colorScheme.onSurface,
                          height: 20,
                          width: 20,
                        ),
                        onTap: () async {
                          storagePermission(context, () async {
                            List<PlatformFile>? files = await pickFiles(
                              context: context,
                              allowedExtensions: ['svg'],
                              allowMultiple: false,
                            );
                            if (context.mounted && (files).isNotEmpty) {
                              context.read<CompanySettingsCubit>().addToFiles(files.first);
                            }
                          });
                        },
                        textInputAction: TextInputAction.done,
                      ),
              );
            },
          ),
        ],
      ),
    );
  }
}
