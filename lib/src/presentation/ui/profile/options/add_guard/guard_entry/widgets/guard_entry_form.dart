import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/city_list_model.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/data/model/state_list_model.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/image_video_carousel_view.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_state.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/widgets/widgets.dart';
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
  late final TextEditingController _guardTypeController;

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
  late final FocusNode _employeeIdFocusNode;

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
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (isEdit) {
        _setEditData(cubit, args);
      }
    });

    final phoneData = _parsePhoneNumber(args.mobile ?? '');
    _initializeControllers(isEdit, state, args, phoneData);
    _initializeFocusNodes();
  }

  void _setEditData(GuardEntryCubit cubit, GuardResponseData args) {
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();

    final data = _parsePhoneNumber(args.mobile ?? '');
    final List<DateTime> weekOffDates = (args.weekoffDates ?? [])
        .expand((plan) => plan.weekOffDates ?? [])
        .map((e) => DateTime.parse(e as String).toCompanyTimeZone(timezone))
        .toSet()
        .toList();

    cubit.setData(
      context: context,
      guardDocuments: args.guardDocuments ?? [],
      weekOffDates: weekOffDates,
      selectImageList: args.guardDocuments?.map((e) => e.fileUrl).toList() ?? [],
      guardCountry: args.address?.country ?? '',
      guardCity: args.address?.city ?? '',
      guardState: args.address?.state ?? '',
      guardType: args.guardType?.title ?? '',
      gender: args.guard?.gender ?? '',
      fullName: args.name ?? '',
      emailAddress: args.email ?? '',
      mobile: data.mobileNumber,
      dateOfBirth: args.guard?.dateOfBirth?.dateFormat('yyyy-MM-dd') ?? '',
      joinDate: args.guard?.joinDate?.convertUtcToZone(timezone) ?? '',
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
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();

    _guardDocumentsController = TextEditingController(text: state.notes.value);

    _fullNameController = TextEditingController(text: isEdit ? (args.name ?? '') : state.fullName.value);

    _emailController = TextEditingController(text: isEdit ? (args.email ?? '') : state.emailAddress.value);

    _passwordController = TextEditingController(text: isEdit ? 'Test@123' : state.password.value);

    _guardTypeController = TextEditingController(text: isEdit ? (args.guardType?.title ?? '') : state.guardType.value);

    _mobileNumberController = MobileNumberController(
      text: isEdit ? phoneData.mobileNumber : state.mobile.value,
      isoCode: phoneData.country?.iso3Code ?? '',
    );

    _dateOfBirthController = TextEditingController(
      text: isEdit ? (args.guard?.dateOfBirth?.dateFormat('yyyy-MM-dd') ?? '') : state.dateOfBirth.value,
    );

    _heightController = TextEditingController(text: isEdit ? (args.guard?.height ?? '') : state.height.value);

    _weightController = TextEditingController(text: isEdit ? (args.guard?.weight ?? '') : state.weight.value);

    _joinDateController = TextEditingController(
      text: isEdit ? (args.guard?.joinDate?.convertUtcToZone(timezone) ?? '') : state.joinDate.value,
    );

    _notesController = TextEditingController(text: isEdit ? (args.guard?.notes ?? '') : state.notes.value);

    _addressController = TextEditingController(text: isEdit ? (args.address?.fullAddress ?? '') : state.address.value);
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
    _employeeIdFocusNode = FocusNode();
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
    _guardTypeController.dispose();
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
    _employeeIdFocusNode.dispose();
    // _locationFocusNode.dispose();
    _guardDocumentsFocusNode.dispose();
    _guardTypeFocusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    List<String> genderList = [
      GenderType.male.getLocalizedValue(),
      GenderType.female.getLocalizedValue(),
      GenderType.other.getLocalizedValue(),
    ];
    return AutofillGroup(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Column(
            spacing: Spacing.medium,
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
                      onEditingComplete: () => widget.args.id.isNullOrEmpty
                          ? _passwordFocusNode.requestFocus()
                          : _guardTypeFocusNode.requestFocus(),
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

              ///guard type
              InputFieldDecoration(
                labelText: localizations.guardType,
                child:
                    BlocSelector<
                      GuardEntryCubit,
                      GuardEntryState,
                      ({ExtraInput guardType, List<dynamic> guardTypeList})
                    >(
                      selector: (state) => (guardType: state.guardType, guardTypeList: state.guardTypeList),

                      builder: (context, value) {
                        final guardType = value.guardType;
                        final guardTypeList = value.guardTypeList;
                        final items = guardTypeList
                            .map((e) => e.title?.toString() ?? '')
                            .where((title) => title.isNotEmpty)
                            .toList();
                        return CommonTextField(
                          controller: _guardTypeController,
                          focusNode: _guardTypeFocusNode,
                          readOnly: true,
                          hintText: localizations.selectGuardType,
                          onTap: () async {
                            context
                                .push(
                                  '${context.currentPath}/common-list',
                                  extra: CommonListArgs(
                                    data: items,
                                    title: localizations.guardTypeList,
                                    selectedItem: guardType.value,
                                  ),
                                )
                                .then((value) {
                                  if (value != null) {
                                    if (context.mounted) {
                                      context.read<GuardEntryCubit>().onGuardTypeChanged(value.toString());
                                      _guardTypeController.text = value.toString();
                                    }
                                    _genderFocusNode.requestFocus();
                                  }
                                });
                          },
                          textInputAction: TextInputAction.next,
                          onChanged: (value) => context.read<GuardEntryCubit>().onGuardTypeChanged(value.toString()),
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
                      dropDownPadding: false,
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
                      suffixIcon: Icon(Icons.calendar_month, color: context.colorScheme.onSurface),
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
                            errorText: height.getErrorMessage(context),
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
                            errorText: password.getErrorMessage(context),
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
                      suffixIcon: Icon(Icons.calendar_month, color: context.colorScheme.onSurface),
                      onTap: () async {
                        await pickDate(
                          context: context,
                          controller: _joinDateController,
                          isDob: false,
                          onChanged: (date) {
                            context.read<GuardEntryCubit>().onJoinDateChanged(date);
                            _employeeIdFocusNode.requestFocus();
                          },
                        );
                      },
                      onChanged: (value) => context.read<GuardEntryCubit>().onJoinDateChanged(value),
                    );
                  },
                ),
              ),

              ///week off
              InputFieldDecoration(
                labelText: localizations.weekOff,
                child: BlocBuilder<GuardEntryCubit, GuardEntryState>(
                  buildWhen: (previous, current) => previous.weekOffDates != current.weekOffDates,
                  builder: (context, state) {
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        InkWell(
                          onTap: () async {
                            context.push('${context.currentPath}/week-off-selection', extra: state.weekOffDates).then((
                              value,
                            ) {
                              if (value != null && value is List<DateTime>) {
                                if (context.mounted) {
                                  context.read<GuardEntryCubit>().onWeekOffDatesChanged(value);
                                }
                              }
                            });
                          },
                          child: InputDecorator(
                            decoration: InputDecoration(
                              hintText: localizations.selectWeekOffDays,
                              suffixIcon: Icon(Icons.calendar_today, color: context.colorScheme.onSurface),
                              contentPadding: const EdgeInsets.symmetric(
                                horizontal: Spacing.medium,
                                vertical: Spacing.small,
                              ),
                            ),
                            isEmpty: true,
                            child: const SizedBox(height: 18),
                          ),
                        ),
                        if (state.weekOffDates.isNotEmpty) ...[
                          const Gap(Spacing.small),
                          Wrap(
                            spacing: Spacing.small,
                            children: List.generate(
                              state.weekOffDates.length,
                              (index) => Chip(
                                onDeleted: () {
                                  final newList = List<DateTime>.from(state.weekOffDates)
                                    ..remove(state.weekOffDates[index]);
                                  context.read<GuardEntryCubit>().onWeekOffDatesChanged(newList);
                                },
                                labelStyle: context.textTheme.bodySmall,
                                labelPadding: const EdgeInsets.symmetric(horizontal: Spacing.xSmall),
                                padding: PaddingValue.zero,
                                visualDensity: VisualDensity.compact,
                                label: Text(DateFormat('MMM dd, yyyy').format(state.weekOffDates[index])),
                              ),
                            ),
                          ),
                        ],
                      ],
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
                      errorText: notes.getErrorMessage(context),
                      maxLength: 250,
                      maxLines: 5,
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
                        context.read<GuardEntryCubit>().onAddressChanged(value.trim());
                      },
                      onEditingComplete: () => _guardCountryFocusNode.requestFocus(),
                      errorText: description.displayError?.getErrorMessage(context),
                      // suffixIcon: const SvgImageFromAsset(SvgIcons.icnLocation),
                    );
                  },
                ),
              ),

              ///country
              InputFieldDecoration(
                labelText: localizations.country,
                child:
                    BlocSelector<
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
                                .then((value) async {
                                  if (value != null) {
                                    if (context.mounted) {
                                      context.read<GuardEntryCubit>().onCountryChanged(value.toString());

                                      ///setting the state variable guardCountry
                                      _guardCountryController.text = value.toString();

                                      ///setting the controller text
                                      context.read<GuardEntryCubit>().onCountryChangeClearData();

                                      ///clearing the city and the state list as country changed
                                      if (_guardStateController.text.isNotEmpty ||
                                          _guardCityController.text.isNotEmpty) {
                                        _guardStateController.clear();
                                        _guardCityController.clear();
                                      }

                                      ///clearing the controllers for it to be empty after country change
                                      final stateEmpty = await context.read<GuardEntryCubit>().getStateList(
                                        value.toString(),
                                      );
                                      if (stateEmpty) {
                                        _guardStateController.text = localizations.thisCountryHasNoState;
                                        _guardCityController.text = localizations.thisStateHasNoCity;
                                      }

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
                child:
                    BlocSelector<
                      GuardEntryCubit,
                      GuardEntryState,
                      ({ExtraInput stateValue, List<StateModel> stateList, ExtraInput countryValue})
                    >(
                      selector: (state) =>
                          (stateValue: state.guardState, stateList: state.stateList, countryValue: state.guardCountry),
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
                                .then((value) async {
                                  if (value != null) {
                                    if (context.mounted) {
                                      context.read<GuardEntryCubit>().onStateChanged(value.toString());
                                      _guardStateController.text = value.toString();
                                      context.read<GuardEntryCubit>().onStateChangeClearData();
                                      if (_guardCityController.text.isNotEmpty) {
                                        _guardCityController.clear();
                                      }
                                      bool cityEmpty = await context.read<GuardEntryCubit>().getCityList(
                                        value.toString(),
                                      );
                                      if (cityEmpty) {
                                        _guardCityController.text = localizations.thisStateHasNoCity;
                                      }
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
                child:
                    BlocSelector<
                      GuardEntryCubit,
                      GuardEntryState,
                      ({ExtraInput cityValue, List<CityModel> cityList, ExtraInput stateValue})
                    >(
                      selector: (state) =>
                          (cityValue: state.guardCity, cityList: state.cityList, stateValue: state.guardState),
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
                ({List<dynamic> filePathList, List<DocumentResponseModel> guardDocuments})
              >(
                selector: (state) => (filePathList: state.selectImageList, guardDocuments: state.guardDocuments),
                builder: (context, stateData) {
                  final filePathList = stateData.filePathList;
                  return InputFieldDecoration(
                    labelText: localizations.guardDocuments,
                    child: filePathList.isNotEmpty
                        ? BuildFileGrid(
                            onDocumentTap: (filePath) {
                              // onTapFile(
                              //   mediaMessage: filePath,
                              //   context: context,
                              //   videoBaseUrl: AppEnvironment.fromDartEnvironment().imageBaseUrl,
                              // );
                              context.push('${context.currentPath}/document-view', extra: filePath);
                            },
                            onRemoveFile: (index) {
                              context.read<GuardEntryCubit>().removeFile(index);
                            },
                            selectImageList: filePathList,
                            onAddMoreDocuments: () {
                              if (filePathList.length < 6) {
                                storagePermission(context, () async {
                                  List<dynamic>? files = await pickFiles(
                                    context: context,
                                    allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp', 'pdf'],
                                    allowMultiple: true,
                                    maxFileSizeMb: 30,
                                    maxFilesCount: 6,
                                    currentFileCount: filePathList.length,
                                  );
                                  if (context.mounted && (files).isNotEmpty) {
                                    context.read<GuardEntryCubit>().addToFiles(files);
                                    FocusManager.instance.primaryFocus?.requestFocus(FocusNode());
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
                              SvgIcons.icnUploadImage,
                              color: context.colorScheme.onSurface,
                              height: 20,
                              width: 20,
                            ),
                            onTap: () async {
                              storagePermission(context, () async {
                                List<dynamic>? files = await pickFiles(
                                  context: context,
                                  allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp'],
                                  allowMultiple: true,
                                  maxFileSizeMb: 30,
                                  maxFilesCount: 6,
                                  currentFileCount: filePathList.length,
                                );
                                if (context.mounted && (files).isNotEmpty) {
                                  context.read<GuardEntryCubit>().addToFiles(files);
                                  FocusManager.instance.primaryFocus?.requestFocus(FocusNode());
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
        ],
      ),
    );
  }

  Future<void> onTapFile({
    required String mediaMessage,
    required BuildContext context,
    required String videoBaseUrl,
  }) async {
    final Widget page = mediaMessage.isImage
        ? ImageShow(imageUrl: '$videoBaseUrl$mediaMessage')
        : mediaMessage.isVideo
        ? ImageVideoCarouselView(
            carouselList: [mediaMessage],
            isCarousel: true,
            videoBaseUrl: videoBaseUrl,
            height: context.height,
            initializeOnTap: false,
            showController: false,
          )
        : PdfView(url: mediaMessage, isPdfFromStorage: true);
    if (context.mounted) {
      context.navigator.push(MaterialPageRoute<void>(builder: (_) => page));
    }
  }

  Future<void> pickDate({
    required BuildContext context,
    required TextEditingController controller,
    required bool isDob,
    required void Function(String formattedDate) onChanged,
  }) async {
    final commonRepository = context.read<CommonRepository>();
    final timezone = commonRepository.getCompanyTimeZone();

    final today = getTimezoneCurrentDate(timezone);

    final firstDate = DateTime(1950);

    final maxDate = isDob
        ? DateTime(today.year - 18, today.month, today.day) // 18+ for DOB
        : DateTime(today.year + 5, 12, 31); // Future allowed for join date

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
