import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/model/city_list_model.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/data/model/state_list_model.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/permission_delegate.dart';

class GuardEntryForm extends StatefulWidget {
  final GuardResponseData args;

  const GuardEntryForm({super.key, required this.args});

  @override
  State<GuardEntryForm> createState() => _GuardEntryFormState();
}

class _GuardEntryFormState extends State<GuardEntryForm> {
  late final TextEditingController _fullNameController;
  late final TextEditingController _emailController;
  late final MobileNumberController _mobileNumberController;
  late final TextEditingController _passwordController;
  late final TextEditingController _dateOfBirthController;
  late final TextEditingController _heightController;
  late final TextEditingController _weightController;
  late final TextEditingController _joinDateController;
  late final TextEditingController _notesController;
  late final TextEditingController _addressController;
  late final TextEditingController _guardCountryController;
  late final TextEditingController _guardStateController;
  late final TextEditingController _guardCityController;

  // late final TextEditingController _locationController;
  late final TextEditingController _guardDocumentsController;

  late final FocusNode _fullNameFocusNode;
  late final FocusNode _emailFocusNode;
  late final FocusNode _mobileFocusNode;
  late final FocusNode _passwordFocusNode;
  late final FocusNode _genderFocusNode;
  late final FocusNode _dateOfBirthFocusNode;
  late final FocusNode _heightFocusNode;
  late final FocusNode _weightFocusNode;
  late final FocusNode _joinDateFocusNode;
  late final FocusNode _addressFocusNode;
  late final FocusNode _notesFocusNode;
  late final FocusNode _guardCountryFocusNode;
  late final FocusNode _guardStateFocusNode;
  late final FocusNode _guardCityFocusNode;

  // late final FocusNode _locationFocusNode;
  late final FocusNode _guardDocumentsFocusNode;
  late final FocusNode _guardTypeFocusNode;

  @override
  void initState() {
    super.initState();

    final cubit = context.read<GuardEntryCubit>();
    final state = cubit.state;
    final args = widget.args;
    final isEdit = args.moduleType == FormActionType.edit.value;
    if (isEdit) {
      _setEditData(cubit, args);
    }

    final phoneData = _parsePhoneNumber(args.mobile ?? '');
    _initializeControllers(isEdit, state, args, phoneData);
    _initializeFocusNodes();
  }

  void _setEditData(GuardEntryCubit cubit, GuardResponseData args) {
    final data = _parsePhoneNumber(args.mobile ?? '');
    cubit.setData(
      guardDocuments: args.guardDocuments ?? [],
      selectImageList: args.guardDocuments?.map((e) => e.fileUrl).toList() ?? [],
      guardCountry: args.address?.country ?? '',
      guardCity: args.address?.city ?? '',
      guardState: args.address?.state ?? '',
      guardType: args.guardType?.title ?? '',
      gender: args.guard?.gender ?? '',
      fullName: args.name ?? '',
      emailAddress: args.email ?? '',
      mobile: data.mobileNumber,
      dateOfBirth: args.guard?.dateOfBirth?.toLocalString('yyyy-MM-dd') ?? '',
      joinDate: args.guard?.joinDate?.toLocalString('yyyy-MM-dd') ?? '',
      height: args.guard?.height ?? '',
      weight: args.guard?.weight ?? '',
      notes: args.guard?.notes ?? '',
      address: args.address?.fullAddress ?? '',
      phoneDetail: data.country?.phoneDetail,
    );
  }

  ({String countryCode, String mobileNumber, Country? country}) _parsePhoneNumber(String phoneNumber) {
    if (phoneNumber.isEmpty) {
      return (countryCode: '', mobileNumber: '', country: null);
    }

    final spaceIndex = phoneNumber.indexOf(' ');
    if (spaceIndex == -1) {
      return (countryCode: '', mobileNumber: phoneNumber, country: null);
    }

    final countryCode = phoneNumber.substring(1, spaceIndex);
    final mobileNumber = phoneNumber.substring(spaceIndex + 1);
    final country = CountryPickerHelper.getCountryByPhoneCode(countryCode);

    return (countryCode: countryCode, mobileNumber: mobileNumber, country: country);
  }

  void _initializeControllers(
    bool isEdit,
    GuardEntryState state,
    GuardResponseData args,
    ({String countryCode, String mobileNumber, Country? country}) phoneData,
  ) {
    _guardDocumentsController = TextEditingController(text: state.notes.value);

    _fullNameController = TextEditingController(text: isEdit ? (args.name ?? '') : state.fullName.value);

    _emailController = TextEditingController(text: isEdit ? (args.email ?? '') : state.emailAddress.value);

    _passwordController = TextEditingController(text: isEdit ? 'Test@123' : state.password.value);

    _mobileNumberController = MobileNumberController(
      text: isEdit ? phoneData.mobileNumber : state.mobile.value,
      isoCode: phoneData.country?.iso3Code ?? '',
    );

    _dateOfBirthController = TextEditingController(
      text: isEdit ? (args.guard?.dateOfBirth?.toLocalString('yyyy-MM-dd') ?? '') : state.dateOfBirth.value,
    );

    _heightController = TextEditingController(text: isEdit ? (args.guard?.height ?? '') : state.height.value);

    _weightController = TextEditingController(text: isEdit ? (args.guard?.weight ?? '') : state.weight.value);

    _joinDateController = TextEditingController(
      text: isEdit ? (args.guard?.joinDate?.toLocalString('yyyy-MM-dd') ?? '') : state.joinDate.value,
    );

    _notesController = TextEditingController(text: isEdit ? (args.guard?.notes ?? '') : state.notes.value);

    _addressController = TextEditingController(text: isEdit ? (args.address?.street ?? '') : state.address.value);
    _guardCountryController = TextEditingController(
      text: isEdit ? (args.address?.country ?? '') : state.guardCountry.value,
    );
    _guardStateController = TextEditingController(text: isEdit ? (args.address?.state ?? '') : state.guardState.value);
    _guardCityController = TextEditingController(text: isEdit ? (args.address?.city ?? '') : state.guardCity.value);
  }

  void _initializeFocusNodes() {
    _fullNameFocusNode = FocusNode();
    _emailFocusNode = FocusNode();
    _mobileFocusNode = FocusNode();
    _passwordFocusNode = FocusNode();
    _genderFocusNode = FocusNode();
    _dateOfBirthFocusNode = FocusNode();
    _heightFocusNode = FocusNode();
    _weightFocusNode = FocusNode();
    _joinDateFocusNode = FocusNode();
    _notesFocusNode = FocusNode();
    _addressFocusNode = FocusNode();
    _guardDocumentsFocusNode = FocusNode();
    _guardTypeFocusNode = FocusNode();
    _guardCountryFocusNode = FocusNode();
    _guardStateFocusNode = FocusNode();
    _guardCityFocusNode = FocusNode();
  }

  @override
  void dispose() {
    _fullNameController.dispose();
    _mobileNumberController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    _heightController.dispose();
    _weightController.dispose();
    _joinDateController.dispose();
    _notesController.dispose();
    _addressController.dispose();
    // _locationController.dispose();
    _guardDocumentsController.dispose();
    _guardCountryController.dispose();
    _guardStateController.dispose();
    _guardCityController.dispose();

    _fullNameFocusNode.dispose();
    _mobileFocusNode.dispose();
    _passwordFocusNode.dispose();
    _dateOfBirthFocusNode.dispose();
    _genderFocusNode.dispose();
    _heightFocusNode.dispose();
    _weightFocusNode.dispose();
    _joinDateFocusNode.dispose();
    _notesFocusNode.dispose();
    _addressFocusNode.dispose();
    _guardCountryFocusNode.dispose();
    _guardStateFocusNode.dispose();
    _guardCityFocusNode.dispose();
    // _locationFocusNode.dispose();
    _guardDocumentsFocusNode.dispose();
    _guardTypeFocusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    List<String> genderList = [localizations.male, localizations.female, localizations.other];
    /*final cubit = context.read<GuardEntryCubit>();
    final state = context.read<GuardEntryCubit>().state;*/
    return AutofillGroup(
      child: Column(
        spacing: Spacing.xLarge,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Column(
            spacing: Spacing.normal,
            children: [
              ///first name
              InputFieldDecoration(
                labelText: localizations.fullName,
                child: BlocSelector<GuardEntryCubit, GuardEntryState, UserNameInput>(
                  selector: (state) => state.fullName,
                  builder: (context, userName) {
                    return CommonTextField(
                      controller: _fullNameController,
                      focusNode: _fullNameFocusNode,
                      hintText: localizations.enterFirstName,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<GuardEntryCubit>().onFirstNameChanged(value),
                      onEditingComplete: () => _emailFocusNode.requestFocus(),
                      errorText: userName.displayError?.getErrorMessage(context),
                    );
                  },
                ),
              ),

              ///email address
              InputFieldDecoration(
                labelText: localizations.emailAddress,
                child: BlocSelector<GuardEntryCubit, GuardEntryState, EmailAddressInput>(
                  selector: (state) => state.emailAddress,
                  builder: (context, emailAddress) {
                    return CommonTextField(
                      controller: _emailController,
                      focusNode: _emailFocusNode,
                      hintText: localizations.enterYourEmailAddress,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<GuardEntryCubit>().onEmailChanged(value),
                      onEditingComplete: () => _mobileFocusNode.requestFocus(),
                      errorText: emailAddress.displayError?.getErrorMessage(context),
                    );
                  },
                ),
              ),

              ///mobile number
              InputFieldDecoration(
                labelText: localizations.mobileNumber,
                child: BlocSelector<GuardEntryCubit, GuardEntryState, MobileInput>(
                  selector: (state) => state.mobile,
                  builder: (context, mobileInput) {
                    return MobileNumberField(
                      isMobileField: true,
                      controller: _mobileNumberController,
                      mobileFocus: _mobileFocusNode,
                      keyboardType: TextInputType.number,
                      hintText: localizations.enterMobileNumber,
                      onEditingComplete: () => _passwordFocusNode.requestFocus(),
                      onChanged: (value) {
                        context.read<GuardEntryCubit>().onMobileChanged(
                          value,
                          _mobileNumberController.country.phoneDetail,
                        );
                      },
                      errorText: mobileInput.displayError?.getErrorMessage(context),
                      inputFormatter: [FilteringTextInputFormatter.digitsOnly],
                    );
                  },
                ),
              ),
              if (widget.args.id.isNullOrEmpty) ...[
                ///password
                InputFieldDecoration(
                  labelText: localizations.password,
                  child: BlocSelector<GuardEntryCubit, GuardEntryState, PasswordInput>(
                    selector: (state) => state.password,
                    builder: (context, password) {
                      return PasswordTextField(
                        controller: _passwordController,
                        focusNode: _passwordFocusNode,
                        hintText: localizations.enterYourPassword,
                        textInputAction: TextInputAction.next,
                        onChanged: (value) => context.read<GuardEntryCubit>().onPasswordChanged(value),
                        onEditingComplete: () => _guardTypeFocusNode.requestFocus(),
                        errorText: password.displayError?.getErrorMessage(context),
                      );
                    },
                  ),
                ),
              ],

              ///gender
              InputFieldDecoration(
                labelText: localizations.guardType,
                child: BlocSelector<
                  GuardEntryCubit,
                  GuardEntryState,
                  ({ExtraInput guardType, List<dynamic> guardTypeList})
                >(
                  selector: (state) => (guardType: state.guardType, guardTypeList: state.guardTypeList),

                  builder: (context, value) {
                    final guardType = value.guardType;
                    final guardTypeList = value.guardTypeList;
                    final items =
                        guardTypeList.map((e) => e.title?.toString() ?? '').where((title) => title.isNotEmpty).toList();
                    return CustomDropDown(
                      key: ValueKey(items.length),
                      items: items,
                      focus: _guardTypeFocusNode,
                      value: guardType.value,
                      onChanged: (value) {
                        context.read<GuardEntryCubit>().onGuardTypeChanged(value ?? '');
                        _genderFocusNode.requestFocus();
                      },
                      hintText: localizations.selectGuardType,
                    );
                  },
                ),
              ),

              ///gender
              InputFieldDecoration(
                labelText: localizations.gender,
                child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                  selector: (state) => state.gender,
                  builder: (context, gender) {
                    return CustomDropDown(
                      items: genderList,
                      focus: _genderFocusNode,
                      value: gender.value,
                      onChanged: (value) {
                        _dateOfBirthFocusNode.requestFocus();
                        context.read<GuardEntryCubit>().onGenderChanged(value ?? '');
                      },
                      hintText: localizations.selectGender,
                    );
                  },
                ),
              ),

              ///date of birth
              InputFieldDecoration(
                labelText: localizations.dateOfBirth,
                child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                  selector: (state) => state.dateOfBirth,
                  builder: (context, dateOfBirth) {
                    return CommonTextField(
                      controller: _dateOfBirthController,
                      focusNode: _dateOfBirthFocusNode,
                      hintText: localizations.dateOfBirth,
                      readOnly: true,
                      suffixIcon: const Icon(Icons.calendar_month),
                      onTap: () async {
                        await pickDate(
                          context: context,
                          controller: _dateOfBirthController,
                          isDob: true,
                          onChanged: (date) {
                            context.read<GuardEntryCubit>().onDateOfBirthChanged(date);
                            _heightFocusNode.requestFocus();
                          },
                        );
                      },
                      onChanged: (value) => context.read<GuardEntryCubit>().onDateOfBirthChanged(value),
                    );
                  },
                ),
              ),

              ///height weight
              Row(
                spacing: Spacing.medium,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  ///height
                  Flexible(
                    child: InputFieldDecoration(
                      labelText: localizations.height,
                      child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                        selector: (state) => state.height,
                        builder: (context, height) {
                          return CommonTextField(
                            controller: _heightController,
                            focusNode: _heightFocusNode,
                            hintText: localizations.enterHeight,
                            keyboardType: TextInputType.number,
                            textInputAction: TextInputAction.next,
                            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                            onChanged: (value) => context.read<GuardEntryCubit>().onHeightChanged(value),
                            onEditingComplete: () => _weightFocusNode.requestFocus(),
                            errorText: height.displayError?.getErrorMessage(context),
                          );
                        },
                      ),
                    ),
                  ),

                  ///weight
                  Flexible(
                    child: InputFieldDecoration(
                      labelText: localizations.weight,
                      child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                        selector: (state) => state.weight,
                        builder: (context, password) {
                          return CommonTextField(
                            controller: _weightController,
                            focusNode: _weightFocusNode,
                            hintText: localizations.enterWeight,
                            inputFormatters: [
                              FilteringTextInputFormatter.digitsOnly,
                              LengthLimitingTextInputFormatter(3),
                            ],
                            textInputAction: TextInputAction.next,
                            keyboardType: TextInputType.number,
                            onChanged: (value) => context.read<GuardEntryCubit>().onWeightChanged(value),
                            onEditingComplete: () => _joinDateFocusNode.requestFocus(),
                            errorText: password.displayError?.getErrorMessage(context),
                          );
                        },
                      ),
                    ),
                  ),
                ],
              ),

              ///date of birth
              InputFieldDecoration(
                labelText: localizations.joinDate,
                child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                  selector: (state) => state.joinDate,
                  builder: (context, joinDate) {
                    return CommonTextField(
                      controller: _joinDateController,
                      hintText: localizations.hintJoinDate,
                      readOnly: true,
                      focusNode: _joinDateFocusNode,
                      suffixIcon: const Icon(Icons.calendar_month),
                      onTap: () async {
                        await pickDate(
                          context: context,
                          controller: _joinDateController,
                          isDob: false,
                          onChanged: (date) {
                            context.read<GuardEntryCubit>().onJoinDateChanged(date);
                            _notesFocusNode.requestFocus();
                          },
                        );
                      },
                      onChanged: (value) => context.read<GuardEntryCubit>().onDateOfBirthChanged(value),
                    );
                  },
                ),
              ),

              ///location
              ///do not remove this comment, can be used in future
              /*InputFieldDecoration(
                labelText: localizations.location,
                child: CommonTextField(
                  onTap: () {
                    locationPermission(context, () {
                      context.push('${context.currentPath}/location-view').then((value) {
                        if (value != null && value is Map<String, dynamic>) {
                          final data = value;
                          Log.debug('Data at location ${data['fullAddress'].toString()}');
                          if (context.mounted) {
                            context.read<GuardEntryCubit>().onLocationChanged(data['fullAddress'].toString());
                          }
                          final double lat = (data['latitude'] as num).toDouble();
                          final double lng = (data['longitude'] as num).toDouble();
                          if (context.mounted) {
                            context.read<GuardEntryCubit>().setLatLong(LatLng(lat, lng));
                          }
                          _notesFocusNode.requestFocus();
                        }
                      });
                    });
                  },
                  readOnly: true,
                  focusNode: _locationFocusNode,
                  onEditingComplete: () => FocusScope.of(context).requestFocus(_passwordFocusNode),
                  textInputAction: TextInputAction.next,
                  fillColor: context.colorScheme.surfaceContainerHighest,
                  controller: _locationController,
                  hintText: localizations.pleaseSelectLocation,
                  suffixIcon: IconButton(
                    onPressed: () {
                      locationPermission(context, () {
                        context.push('${context.currentPath}/location-view').then((value) {
                          if (value != null && value is Map<String, dynamic>) {
                            final data = value;
                            Log.debug('Datra at location ${data['fullAddress'].toString()}');

                            if (context.mounted) {
                              context.read<GuardEntryCubit>().onLocationChanged(data['fullAddress'].toString());
                            }
                            final double lat = (data['latitude'] as num).toDouble();
                            final double lng = (data['longitude'] as num).toDouble();
                            if (context.mounted) {
                              context.read<GuardEntryCubit>().setLatLong(LatLng(lat, lng));
                            }
                          }
                        });
                      });
                      _notesFocusNode.requestFocus();
                    },
                    icon: SvgImageFromAsset(SvgIcons.location, color: context.colorScheme.onSurfaceVariant),
                  ),
                ),
              ),*/

              ///notes
              InputFieldDecoration(
                labelText: localizations.notes,
                child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                  selector: (state) => state.notes,
                  builder: (context, notes) {
                    return CommonTextField(
                      controller: _notesController,
                      focusNode: _notesFocusNode,
                      hintText: localizations.enterNotes,
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<GuardEntryCubit>().onNotesChanged(value),
                      onEditingComplete: () => _addressFocusNode.requestFocus(),
                      errorText: notes.displayError?.getErrorMessage(context),
                    );
                  },
                ),
              ),

              ///address
              InputFieldDecoration(
                labelText: localizations.addressLabel,
                child: BlocSelector<GuardEntryCubit, GuardEntryState, AddressInput>(
                  selector: (state) => state.address,
                  builder: (context, description) {
                    return CommonTextField(
                      controller: _addressController,
                      focusNode: _addressFocusNode,
                      hintText: localizations.pleaseEnterAddress,
                      onChanged: (value) {
                        context.read<GuardEntryCubit>().onAddressChanged(value);
                      },
                      onEditingComplete: () {
                        _guardDocumentsFocusNode.requestFocus();
                      },
                      errorText: description.displayError?.getErrorMessage(context),
                      // suffixIcon: const SvgImageFromAsset(SvgIcons.icnLocation),
                    );
                  },
                ),
              ),

              ///country
              InputFieldDecoration(
                labelText: localizations.country,
                child: BlocSelector<
                  GuardEntryCubit,
                  GuardEntryState,
                  ({ExtraInput countryValue, List<CountryModel> countryList})
                >(
                  selector: (state) => (countryValue: state.guardCountry, countryList: state.countryList),
                  builder: (context, value) {
                    final country = value.countryValue;
                    final countryList = value.countryList;
                    final items = countryList.map((e) => e.name ?? '').toList();
                    return CommonTextField(
                      controller: _guardCountryController,
                      focusNode: _guardCountryFocusNode,
                      readOnly: true,
                      hintText: localizations.pleaseSelectCountry,
                      onTap: () async {
                        context
                            .push(
                              '${context.currentPath}/common-list',
                              extra: CommonListArgs(
                                data: items,
                                title: localizations.countryList,
                                selectedItem: country.value,
                              ),
                            )
                            .then((value) {
                              if (value != null) {
                                if (context.mounted) {
                                  context.read<GuardEntryCubit>().onCountryChanged(value.toString());

                                  ///setting the state variable guardCountry
                                  _guardCountryController.text = value.toString();

                                  ///setting the controller text
                                  context.read<GuardEntryCubit>().onCountryChangeClearData();

                                  ///clearing the city and the state list as country changed
                                  if (_guardStateController.text.isNotEmpty || _guardCityController.text.isNotEmpty) {
                                    _guardStateController.clear();
                                    _guardCityController.clear();
                                  }

                                  ///clearing the controllers for it to be empty after country change
                                  context.read<GuardEntryCubit>().getStateList(value.toString());

                                  ///state api to be called after country selected
                                }
                                _guardStateFocusNode.requestFocus();
                              }
                            });
                      },
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<GuardEntryCubit>().onCountryChanged(value),
                    );
                  },
                ),
              ),
              InputFieldDecoration(
                labelText: localizations.state,
                child: BlocSelector<
                  GuardEntryCubit,
                  GuardEntryState,
                  ({ExtraInput stateValue, List<StateModel> stateList, ExtraInput countryValue})
                >(
                  selector:
                      (state) => (
                        stateValue: state.guardState,
                        stateList: state.stateList,
                        countryValue: state.guardCountry,
                      ),
                  builder: (context, value) {
                    final stateValue = value.stateValue;
                    final countryValue = value.countryValue;
                    final stateList = value.stateList;
                    final items = stateList.map((e) => e.name ?? '').toList();
                    return CommonTextField(
                      controller: _guardStateController,
                      focusNode: _guardStateFocusNode,
                      readOnly: true,
                      hintText: localizations.pleaseSelectState,
                      onTap: () async {
                        if (countryValue.value.isEmpty) {
                          showErrorMessage(context: context, content: localizations.pleaseSelectCountryFirst);
                          return;
                        }
                        context
                            .push(
                              '${context.currentPath}/common-list',
                              extra: CommonListArgs(
                                data: items,
                                title: localizations.stateList,
                                selectedItem: stateValue.value,
                              ),
                            )
                            .then((value) {
                              if (value != null) {
                                if (context.mounted) {
                                  context.read<GuardEntryCubit>().onStateChanged(value.toString());
                                  _guardStateController.text = value.toString();
                                  context.read<GuardEntryCubit>().onStateChangeClearData();
                                  if (_guardCityController.text.isNotEmpty) {
                                    _guardCityController.clear();
                                  }
                                  context.read<GuardEntryCubit>().getCityList(value.toString());
                                }
                                _guardCityFocusNode.requestFocus();
                              }
                            });
                      },
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<GuardEntryCubit>().onCountryChanged(value),
                    );
                  },
                ),
              ),
              InputFieldDecoration(
                labelText: localizations.city,
                child: BlocSelector<
                  GuardEntryCubit,
                  GuardEntryState,
                  ({ExtraInput cityValue, List<CityModel> cityList, ExtraInput stateValue})
                >(
                  selector:
                      (state) => (cityValue: state.guardCity, cityList: state.cityList, stateValue: state.guardState),
                  builder: (context, value) {
                    final cityValue = value.cityValue;
                    final stateValue = value.stateValue;
                    final cityList = value.cityList;
                    final items = cityList.map((e) => e.name ?? '').toList();
                    return CommonTextField(
                      controller: _guardCityController,
                      focusNode: _guardCityFocusNode,
                      readOnly: true,
                      hintText: localizations.pleaseSelectCity,
                      onTap: () async {
                        if (stateValue.value.isEmpty) {
                          showErrorMessage(context: context, content: localizations.pleaseSelectStateFirst);
                          return;
                        }
                        context
                            .push(
                              '${context.currentPath}/common-list',
                              extra: CommonListArgs(
                                data: items,
                                title: localizations.cityList,
                                selectedItem: cityValue.value,
                              ),
                            )
                            .then((value) {
                              if (value != null) {
                                if (context.mounted) {
                                  context.read<GuardEntryCubit>().onCityChanged(value.toString());
                                  _guardCityController.text = value.toString();
                                }
                                _guardDocumentsFocusNode.requestFocus();
                              }
                            });
                      },
                      textInputAction: TextInputAction.next,
                      onChanged: (value) => context.read<GuardEntryCubit>().onCountryChanged(value),
                    );
                  },
                ),
              ),
              BlocSelector<
                GuardEntryCubit,
                GuardEntryState,
                ({List<dynamic> filePathList, List<GuardDocument> guardDocuments})
              >(
                selector: (state) => (filePathList: state.selectImageList, guardDocuments: state.guardDocuments),
                builder: (context, stateData) {
                  final filePathList = stateData.filePathList;
                  return InputFieldDecoration(
                    labelText: localizations.guardDocuments,
                    child:
                        filePathList.isNotEmpty
                            ? BuildFileGrid(
                              onAddMoreDocuments: () {
                                if (filePathList.length < 6) {
                                  storagePermission(context, () async {
                                    List<dynamic>? files = await pickFiles(
                                      context: context,
                                      allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp', 'pdf'],
                                      allowMultiple: true,
                                      maxFilesCount: 6 - filePathList.length,
                                      maxFileSizeMb: 30,
                                    );
                                    if (context.mounted) {
                                      context.read<GuardEntryCubit>().addToFiles(files);
                                    }
                                  });
                                } else {
                                  showErrorMessage(context: context, content: context.localizations.fileCountLimit(6));
                                }
                              },
                            )
                            : CommonTextField(
                              controller: _guardDocumentsController,
                              focusNode: _guardDocumentsFocusNode,
                              readOnly: true,
                              hintText: localizations.uploadDocuments,
                              suffixIcon: SvgImageFromAsset(
                                SvgIcons.imageUpload,
                                color: context.colorScheme.onSurfaceVariant,
                                height: 20,
                                width: 20,
                              ),
                              onTap: () async {
                                storagePermission(context, () async {
                                  List<dynamic>? files = await pickFiles(
                                    context: context,
                                    allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp'],
                                    allowMultiple: true,
                                    maxFilesCount: 6,
                                    maxFileSizeMb: 30,
                                  );
                                  if (context.mounted && (files).isNotEmpty) {
                                    context.read<GuardEntryCubit>().addToFiles(files);
                                  }
                                });
                              },
                              textInputAction: TextInputAction.done,
                              onChanged: (value) => context.read<GuardEntryCubit>().onNotesChanged(value),
                            ),
                  );
                },
              ),
            ],
          ),
        ],
      ),
    );
  }

  Future<void> pickDate({
    required BuildContext context,
    required TextEditingController controller,
    required bool isDob,
    required void Function(String formattedDate) onChanged,
  }) async {
    final today = DateTime.now();

    final firstDate = isDob ? DateTime(1950) : DateTime.now();

    final maxDate =
        isDob
            ? DateTime(today.year - 18, today.month, today.day) // 18+ for DOB
            : DateTime(2100, 1, 1); // Future allowed for join date

    DateTime initialDate;
    if (controller.text.isNotEmpty) {
      try {
        initialDate = DateFormat('yyyy-MM-dd').parse(controller.text);
      } catch (_) {
        initialDate = isDob ? maxDate : today;
      }
    } else {
      initialDate = isDob ? maxDate : today;
    }

    // Clamp to valid range
    if (initialDate.isAfter(maxDate)) {
      initialDate = maxDate;
    } else if (initialDate.isBefore(firstDate)) {
      initialDate = firstDate;
    }

    final DateTime? dateTime = await showDatePicker(
      context: context,
      initialDate: initialDate,
      firstDate: firstDate,
      lastDate: maxDate,
      initialEntryMode: DatePickerEntryMode.calendarOnly,
    );

    if (dateTime != null) {
      final formattedDate = dateTime.dateFormat('yyyy-MM-dd');
      controller.text = formattedDate;

      if (context.mounted) {
        onChanged(formattedDate);
      }
    }
  }

  Future<List<PlatformFile>> pickFiles({
    required BuildContext context,
    int maxFilesCount = 10,
    int maxFileSizeMb = 30,
    List<String> allowedExtensions = const ['pdf', 'jpeg', 'jpg', 'png', 'webp'],
    bool allowMultiple = false,
  }) async {
    final result = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowMultiple: allowMultiple,
      allowedExtensions: allowedExtensions,
      withData: true,
    );

    if (result == null) return [];

    List<PlatformFile> unsupportedFiles = [];
    List<PlatformFile> overSizedFiles = [];
    List<PlatformFile> validFiles = [];

    for (final file in result.files) {
      final fileExtension = file.extension?.toLowerCase();

      if (!allowedExtensions.contains(fileExtension)) {
        unsupportedFiles.add(file);
      } else if ((file.size / (1024 * 1024)) > maxFileSizeMb) {
        overSizedFiles.add(file);
      } else if (file.bytes != null) {
        validFiles.add(file);
      }
    }

    if (unsupportedFiles.isNotEmpty && context.mounted) {
      showErrorMessage(context: context, content: context.localizations.filesUnsupportedTypeDesc);
    }

    if (overSizedFiles.isNotEmpty && context.mounted) {
      showErrorMessage(context: context, content: context.localizations.fileSizeLimit(maxFileSizeMb));
    }

    if (validFiles.length > maxFilesCount && context.mounted) {
      validFiles = validFiles.take(maxFilesCount).toList();
      showErrorMessage(context: context, content: context.localizations.fileCountLimit(maxFilesCount));
    }

    return validFiles;
  }

  Future<void> storagePermission(BuildContext context, VoidCallback onTap) async {
    final permissionDelegate = StoragePermissionDelegate(context);
    bool hasPermission = await permissionDelegate.hasPermission;
    if (!hasPermission) {
      permissionDelegate.showPermissionDeniedAlert();
      return;
    }
    if (hasPermission) onTap.call();
  }
}
