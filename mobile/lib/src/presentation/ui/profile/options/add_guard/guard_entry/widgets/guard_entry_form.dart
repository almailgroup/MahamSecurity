import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/city_list_model.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/data/model/state_list_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/image_video_carousel_view.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/input_formatters.dart';
import 'package:security_saas/src/utils/permission_delegate.dart';

import 'change_leave_policy_dialog.dart';

const int _maxGuardDocuments = 6;

Future<void> _pickGuardDocuments(BuildContext context, {required int currentFileCount}) {
  return onPickDocuments(
    context,
    currentFileCount: currentFileCount,
    maxFilesCount: _maxGuardDocuments,
    onFilesPicked: (files) => context.read<GuardEntryCubit>().addToFiles(files),
  );
}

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
  late final TextEditingController _employeeIdController;
  late final TextEditingController _notesController;
  late final TextEditingController _addressController;
  late final TextEditingController _guardCountryController;
  late final TextEditingController _guardStateController;
  late final TextEditingController _guardCityController;
  late final TextEditingController _passportNumberController;
  late final TextEditingController _passportExpiryDateController;
  late final TextEditingController _drivingLicenceNumberController;
  late final TextEditingController _drivingLicenceExpiryDateController;
  late final TextEditingController _qualificationController;
  late final TextEditingController _experienceController;

  late final TextEditingController _siteIdController;
  late final TextEditingController _nationalityController;
  late final TextEditingController _civilIdController;
  late final TextEditingController _civilIdExpiryDateController;
  late final TextEditingController _selfieReminderIntervalController;
  late final TextEditingController _presentAddressCountryController;
  late final TextEditingController _presentAddressStateController;
  late final TextEditingController _presentAddressCityController;
  late final TextEditingController _presentAddressDetailsController;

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
  late final FocusNode _passportNumberFocusNode;
  late final FocusNode _passportExpiryDateFocusNode;
  late final FocusNode _drivingLicenceNumberFocusNode;
  late final FocusNode _drivingLicenceExpiryDateFocusNode;
  late final FocusNode _qualificationFocusNode;
  late final FocusNode _experienceFocusNode;

  late final FocusNode _siteIdFocusNode;
  late final FocusNode _leavePolicyFocusNode;
  late final FocusNode _nationalityFocusNode;
  late final FocusNode _civilIdFocusNode;
  late final FocusNode _civilIdExpiryDateFocusNode;
  late final FocusNode _selfieReminderIntervalFocusNode;
  late final FocusNode _presentAddressCountryFocusNode;
  late final FocusNode _presentAddressStateFocusNode;
  late final FocusNode _presentAddressCityFocusNode;
  late final FocusNode _presentAddressDetailsFocusNode;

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
    final List<int> weekOffDays = args.guard?.weekOffDays ?? [];
    final String nationality =
        cubit.state.countryList.firstWhereOrNull((e) => (e.id ?? '') == (args.guard?.nationality ?? ''))?.nationality ??
        '';

    cubit.setData(
      context: context,
      guardDocuments: args.guardDocuments ?? [],
      weekOffDays: weekOffDays,
      selectImageList: args.guardDocuments?.map((e) => e.fileUrl).toList() ?? <dynamic>[],
      guardCountry: args.address?.country ?? '',
      guardCity: args.address?.city ?? '',
      guardState: args.address?.state ?? '',
      guardType: args.guardType?.title ?? '',
      guardTypeId: args.guardType?.id,
      gender: args.guard?.gender ?? '',
      fullName: args.name ?? '',
      emailAddress: args.email ?? '',
      mobile: data.mobileNumber,
      dateOfBirth: args.guard?.dateOfBirth?.dateFormat('yyyy-MM-dd') ?? '',
      joinDate: args.guard?.joinDate?.convertUtcToZone(timezone) ?? '',
      employeeId: args.guard?.guardNumber ?? '',
      height: args.guard?.height ?? '',
      weight: args.guard?.weight ?? '',
      notes: args.guard?.notes ?? '',
      address: args.address?.fullAddress ?? '',
      passportNumber: args.guard?.passportNumber ?? '',
      passportExpiryDate: args.guard?.passportExpiryDate?.dateFormat('yyyy-MM-dd') ?? '',
      drivingLicenceNumber: args.guard?.drivingLicence ?? '',
      drivingLicenceExpiryDate: args.guard?.drivingLicenceExpiryDate?.dateFormat('yyyy-MM-dd') ?? '',
      qualification: args.guard?.qualification ?? '',
      experience: args.guard?.experience?.toString() ?? '',
      siteId: args.guard?.siteId ?? '',
      leavePolicyId: args.guard?.leavePolicyId ?? args.leavePolicyId ?? '',
      nationality: nationality,
      civilId: args.guard?.civilId ?? '',
      civilIdExpiryDate: args.guard?.civilIdExpiryDate?.dateFormat('yyyy-MM-dd') ?? '',
      selfieReminderInterval: args.guard?.selfieReminderInterval?.toString() ?? '',
      presentAddressDetails: args.guard?.presentAddress?.fullAddress ?? '',
      presentAddressCountry: args.guard?.presentAddress?.country ?? '',
      presentAddressState: args.guard?.presentAddress?.state ?? '',
      presentAddressCity: args.guard?.presentAddress?.city ?? '',
      presentAddressCountryId: null,
      presentAddressStateId: null,
      presentAddressCityId: null,
      profileImage: args.profileImage,
      phoneDetail: data.country?.phoneDetail,
      assetReturnEnabled: args.guard?.assetReturnEnabled ?? false,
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

    _employeeIdController = TextEditingController(
      text: isEdit ? (args.guard?.guardNumber ?? '') : state.employeeId.value,
    );

    _notesController = TextEditingController(text: isEdit ? (args.guard?.notes ?? '') : state.notes.value);

    _addressController = TextEditingController(text: isEdit ? (args.address?.fullAddress ?? '') : state.address.value);
    _guardCountryController = TextEditingController(
      text: isEdit ? (args.address?.country ?? '') : state.guardCountry.value,
    );
    _guardStateController = TextEditingController(text: isEdit ? (args.address?.state ?? '') : state.guardState.value);
    _guardCityController = TextEditingController(text: isEdit ? (args.address?.city ?? '') : state.guardCity.value);

    _passportNumberController = TextEditingController(
      text: isEdit ? (args.guard?.passportNumber ?? '') : state.passportNumber.value,
    );
    _passportExpiryDateController = TextEditingController(
      text: isEdit ? (args.guard?.passportExpiryDate?.dateFormat('yyyy-MM-dd') ?? '') : state.passportExpiryDate.value,
    );
    _drivingLicenceNumberController = TextEditingController(
      text: isEdit ? (args.guard?.drivingLicence ?? '') : state.drivingLicenceNumber.value,
    );
    _drivingLicenceExpiryDateController = TextEditingController(
      text: isEdit
          ? (args.guard?.drivingLicenceExpiryDate?.dateFormat('yyyy-MM-dd') ?? '')
          : state.drivingLicenceExpiryDate.value,
    );
    _qualificationController = TextEditingController(
      text: isEdit ? (args.guard?.qualification ?? '') : state.qualification.value,
    );
    _experienceController = TextEditingController(
      text: isEdit ? (args.guard?.experience?.toString() ?? '') : state.experience.value,
    );

    _siteIdController = TextEditingController(text: isEdit ? (args.siteId ?? '') : state.siteId.value);

    final String nationality =
        state.countryList.firstWhereOrNull((e) => (e.id ?? '') == (args.guard?.nationality ?? ''))?.nationality ?? '';
    _nationalityController = TextEditingController(text: isEdit ? nationality : state.nationality.value);

    _civilIdController = TextEditingController(text: isEdit ? (args.guard?.civilId ?? '') : state.civilId.value);
    _civilIdExpiryDateController = TextEditingController(
      text: isEdit ? (args.guard?.civilIdExpiryDate?.dateFormat('yyyy-MM-dd') ?? '') : state.civilIdExpiryDate.value,
    );
    _selfieReminderIntervalController = TextEditingController(
      text: isEdit ? (args.guard?.selfieReminderInterval?.toString() ?? '') : state.selfieReminderInterval.value,
    );

    _presentAddressCountryController = TextEditingController(
      text: isEdit ? (args.guard?.presentAddress?.country ?? '') : state.presentAddressCountry.value,
    );
    _presentAddressStateController = TextEditingController(
      text: isEdit ? (args.guard?.presentAddress?.state ?? '') : state.presentAddressState.value,
    );
    _presentAddressCityController = TextEditingController(
      text: isEdit ? (args.guard?.presentAddress?.city ?? '') : state.presentAddressCity.value,
    );
    _presentAddressDetailsController = TextEditingController(
      text: isEdit ? (args.guard?.presentAddress?.fullAddress ?? '') : state.presentAddressDetails.value,
    );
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
    _passportNumberFocusNode = FocusNode();
    _passportExpiryDateFocusNode = FocusNode();
    _drivingLicenceNumberFocusNode = FocusNode();
    _drivingLicenceExpiryDateFocusNode = FocusNode();
    _qualificationFocusNode = FocusNode();
    _experienceFocusNode = FocusNode();
    _siteIdFocusNode = FocusNode();
    _leavePolicyFocusNode = FocusNode();
    _nationalityFocusNode = FocusNode();
    _civilIdFocusNode = FocusNode();
    _civilIdExpiryDateFocusNode = FocusNode();
    _selfieReminderIntervalFocusNode = FocusNode();
    _presentAddressCountryFocusNode = FocusNode();
    _presentAddressStateFocusNode = FocusNode();
    _presentAddressCityFocusNode = FocusNode();
    _presentAddressDetailsFocusNode = FocusNode();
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
    _employeeIdController.dispose();
    _notesController.dispose();
    _addressController.dispose();
    _guardTypeController.dispose();
    // _locationController.dispose();
    _guardDocumentsController.dispose();
    _guardCountryController.dispose();
    _guardStateController.dispose();
    _guardCityController.dispose();
    _passportNumberController.dispose();
    _passportExpiryDateController.dispose();
    _drivingLicenceNumberController.dispose();
    _drivingLicenceExpiryDateController.dispose();
    _qualificationController.dispose();
    _experienceController.dispose();
    _siteIdController.dispose();
    _nationalityController.dispose();
    _civilIdController.dispose();
    _civilIdExpiryDateController.dispose();
    _selfieReminderIntervalController.dispose();
    _presentAddressCountryController.dispose();
    _presentAddressStateController.dispose();
    _presentAddressCityController.dispose();
    _presentAddressDetailsController.dispose();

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
    _passportNumberFocusNode.dispose();
    _passportExpiryDateFocusNode.dispose();
    _drivingLicenceNumberFocusNode.dispose();
    _drivingLicenceExpiryDateFocusNode.dispose();
    _qualificationFocusNode.dispose();
    _experienceFocusNode.dispose();
    _siteIdFocusNode.dispose();
    _leavePolicyFocusNode.dispose();
    _nationalityFocusNode.dispose();
    _civilIdFocusNode.dispose();
    _civilIdExpiryDateFocusNode.dispose();
    _selfieReminderIntervalFocusNode.dispose();
    _presentAddressCountryFocusNode.dispose();
    _presentAddressStateFocusNode.dispose();
    _presentAddressCityFocusNode.dispose();
    _presentAddressDetailsFocusNode.dispose();
    // _locationFocusNode.dispose();
    _guardDocumentsFocusNode.dispose();
    _guardTypeFocusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final isEdit = widget.args.moduleType == FormActionType.edit.value;
    List<String> genderList = [
      GenderType.male.getLocalizedValue(),
      GenderType.female.getLocalizedValue(),
      GenderType.other.getLocalizedValue(),
    ];
    return BlocListener<GuardEntryCubit, GuardEntryState>(
      listenWhen: (prev, curr) =>
          prev.selfieReminderInterval.value != curr.selfieReminderInterval.value ||
          prev.presentAddressDetails.value != curr.presentAddressDetails.value ||
          prev.presentAddressCountry.value != curr.presentAddressCountry.value ||
          prev.presentAddressState.value != curr.presentAddressState.value ||
          prev.presentAddressCity.value != curr.presentAddressCity.value,
      listener: (context, state) {
        final newSelfieValue = state.selfieReminderInterval.value;
        if (newSelfieValue.isNotEmpty && _selfieReminderIntervalController.text != newSelfieValue && widget.args.moduleType != FormActionType.edit.value) {
          _selfieReminderIntervalController.text = newSelfieValue;
        }
        if (_presentAddressDetailsController.text != state.presentAddressDetails.value) {
          _presentAddressDetailsController.text = state.presentAddressDetails.value;
        }
        if (_presentAddressCountryController.text != state.presentAddressCountry.value) {
          _presentAddressCountryController.text = state.presentAddressCountry.value;
        }
        if (_presentAddressStateController.text != state.presentAddressState.value) {
          _presentAddressStateController.text = state.presentAddressState.value;
        }
        if (_presentAddressCityController.text != state.presentAddressCity.value) {
          _presentAddressCityController.text = state.presentAddressCity.value;
        }
      },
      child: AutofillGroup(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: Spacing.medium,
          children: [
            BlocSelector<GuardEntryCubit, GuardEntryState, ({String? localPath, dynamic profileImage})>(
              selector: (state) => (localPath: state.localProfilePath, profileImage: state.profileImage),
              builder: (context, value) => _GuardProfilePicker(localPath: value.localPath, profileImage: value.profileImage),
            ),

            ///first name
            InputFieldDecoration(
              labelText: localizations.fullName,
              isRequired: true,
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
                  final errorText = () {
                    final displayError = emailAddress.displayError;
                    if (displayError == null) return null;
                    if (displayError == EmailAddressInputError.required) {
                      return null;
                    }
                    return displayError.getErrorMessage(context);
                  }();
                  return CommonTextField(
                    controller: _emailController,
                    focusNode: _emailFocusNode,
                    hintText: localizations.enterYourEmailAddress,
                    textInputAction: TextInputAction.next,
                    onChanged: (value) => context.read<GuardEntryCubit>().onEmailChanged(value),
                    onEditingComplete: () => _mobileFocusNode.requestFocus(),
                    errorText: errorText,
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
                  final errorText = () {
                    final displayError = mobileInput.displayError;
                    if (displayError == null) return null;
                    if (displayError == MobileInputError.required) {
                      return null;
                    }
                    return displayError.getErrorMessage(context);
                  }();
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
                    errorText: errorText,
                    inputFormatter: [FilteringTextInputFormatter.digitsOnly],
                  );
                },
              ),
            ),

            BlocSelector<GuardEntryCubit, GuardEntryState, bool>(
              selector: (state) => state.hasMobileOrEmail,
              builder: (context, hasMobileOrEmail) {
                if (hasMobileOrEmail) return const SizedBox.shrink();
                return Container(
                  width: double.infinity,
                  decoration: const BoxDecoration(borderRadius: ShapeBorderRadius.medium),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    spacing: Spacing.normal,
                    children: [
                      const Icon(Icons.warning_amber_rounded, size: 22, color: Color(0xFFE61C53)),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          spacing: 4,
                          children: [
                            Text(
                              localizations.mobileOrEmailRequiredError,
                              style: context.textTheme.bodyMedium?.copyWith(
                                color: const Color(0xFFE61C53),
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                );
              },
            ),
            if (widget.args.id.isNullOrEmpty) ...[
              ///password
              InputFieldDecoration(
                labelText: localizations.password,
                isRequired: true,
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
              labelText: localizations.employeeType,
              isRequired: true,
              child: BlocSelector<GuardEntryCubit, GuardEntryState, ({ExtraInput guardType, List<GuardType> guardTypeList})>(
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
                        hintText: localizations.selectEmployeeType,
                        onTap: () async {
                          context
                              .push(
                                '${context.currentPath}/common-list',
                                extra: CommonListArgs(
                                  data: items,
                                  title: localizations.employeeTypeList,
                                  selectedItem: guardType.value,
                                ),
                              )
                              .then((value) {
                                if (value == null || !context.mounted) return;
                                final selectedTitle = value.toString();
                                final selectedType = guardTypeList.firstWhereOrNull((e) => e.title == selectedTitle);
                                final selectedId = selectedType?.id;
                                if (selectedId == null || selectedId.isEmpty) return;
                                context.read<GuardEntryCubit>().onGuardTypeChanged(
                                  id: selectedId,
                                  title: selectedType?.title ?? selectedTitle,
                                );
                                _guardTypeController.text = selectedType?.title ?? selectedTitle;
                                _genderFocusNode.requestFocus();
                              });
                        },
                        textInputAction: TextInputAction.next,
                      );
                    },
                  ),
            ),

            ///gender
            InputFieldDecoration(
              labelText: localizations.gender,
              isRequired: true,
              child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                selector: (state) => state.gender,
                builder: (context, gender) {
                  return CustomDropDown(
                    items: genderList,
                    focus: _genderFocusNode,
                    dropDownPadding: false,
                    value: gender.value,
                    isReadOnly: isEdit,
                    canPick: !isEdit,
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
              isRequired: true,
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
                          enabled: !isEdit,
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
                          enabled: !isEdit,
                          inputFormatters: [
                            FilteringTextInputFormatter.digitsOnly,
                            LengthLimitingTextInputFormatter(3),
                          ],
                          textInputAction: TextInputAction.next,
                          keyboardType: TextInputType.number,
                          onChanged: (value) => context.read<GuardEntryCubit>().onWeightChanged(value),
                          onEditingComplete: () => _addressFocusNode.requestFocus(),
                          errorText: password.getErrorMessage(context),
                        );
                      },
                    ),
                  ),
                ),
              ],
            ),

            ///Permanent address
            Container(
              decoration: BoxDecoration(
                color: context.colorScheme.onSurface.withValues(alpha: 0.1),
                border: Border.all(color: context.colorScheme.onPrimaryContainer.applyOpacity(0.3)),
                borderRadius: ShapeBorderRadius.small,
              ),
              padding: const EdgeInsets.all(Spacing.small),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: Spacing.medium,
                children: [
                  Align(
                    alignment: Alignment.centerLeft,
                    child: Text.rich(
                      TextSpan(
                        text: localizations.permanentAddress,
                        style: context.textTheme.titleMedium?.copyWith(color: context.colorScheme.primary),
                        children: [
                          TextSpan(
                            text: ' *',
                            style: context.textTheme.titleMedium?.copyWith(color: context.colorScheme.error),
                          ),
                        ],
                      ),
                    ),
                  ),

                  ///address
                  InputFieldDecoration(
                    labelText: localizations.addressLabel,
                    isRequired: true,
                    child: BlocSelector<GuardEntryCubit, GuardEntryState, AddressInput>(
                      selector: (state) => state.address,
                      builder: (context, description) {
                        return CommonTextField(
                          controller: _addressController,
                          focusNode: _addressFocusNode,
                          hintText: localizations.permanentPleaseEnterAddress,
                          onChanged: (value) {
                            context.read<GuardEntryCubit>().onAddressChanged(value.trim());
                          },
                          onEditingComplete: () => _guardCountryFocusNode.requestFocus(),
                          errorText: description.displayError?.getErrorMessage(context),
                        );
                      },
                    ),
                  ),

                  ///country
                  _LocationDropdownField<({ExtraInput countryValue, List<CountryModel> countryList})>(
                    labelText: localizations.country,
                    isRequired: true,
                    hintText: localizations.permanentPleaseSelectCountry,
                    listTitle: localizations.countryList,
                    controller: _guardCountryController,
                    focusNode: _guardCountryFocusNode,
                    nextFocusNode: _guardStateFocusNode,
                    selector: (state) => (countryValue: state.guardCountry, countryList: state.countryList),
                    getInputValue: (value) => value.countryValue.value,
                    getItems: (value) => value.countryList.map((e) => e.name ?? '').toList(),
                    onChanged: (context, value) => context.read<GuardEntryCubit>().onCountryChanged(value),
                    onSelectionComplete: (context, value) async {
                      context.read<GuardEntryCubit>().onCountryChangeClearData();
                      if (_guardStateController.text.isNotEmpty || _guardCityController.text.isNotEmpty) {
                        _guardStateController.clear();
                        _guardCityController.clear();
                      }
                      final stateEmpty = await context.read<GuardEntryCubit>().getStateList(value);
                      if (stateEmpty) {
                        _guardStateController.text = localizations.thisCountryHasNoState;
                        _guardCityController.text = localizations.thisStateHasNoCity;
                      }
                    },
                  ),
                  _LocationDropdownField<
                    ({ExtraInput stateValue, List<StateModel> stateList, ExtraInput countryValue})
                  >(
                    labelText: localizations.state,
                    hintText: localizations.permanentPleaseSelectState,
                    listTitle: localizations.stateList,
                    controller: _guardStateController,
                    focusNode: _guardStateFocusNode,
                    nextFocusNode: _guardCityFocusNode,
                    selector: (state) =>
                        (stateValue: state.guardState, stateList: state.stateList, countryValue: state.guardCountry),
                    getInputValue: (value) => value.stateValue.value,
                    getItems: (value) => value.stateList.map((e) => e.name ?? '').toList(),
                    prerequisiteMet: (value) => value.countryValue.value.isNotEmpty,
                    prerequisiteErrorMessage: localizations.pleaseSelectCountryFirst,
                    onChanged: (context, value) => context.read<GuardEntryCubit>().onStateChanged(value),
                    onSelectionComplete: (context, value) async {
                      context.read<GuardEntryCubit>().onStateChangeClearData();
                      if (_guardCityController.text.isNotEmpty) {
                        _guardCityController.clear();
                      }
                      final cityEmpty = await context.read<GuardEntryCubit>().getCityList(value);
                      if (cityEmpty) {
                        _guardCityController.text = localizations.thisStateHasNoCity;
                      }
                    },
                  ),
                  _LocationDropdownField<({ExtraInput cityValue, List<CityModel> cityList, ExtraInput stateValue})>(
                    labelText: localizations.city,
                    hintText: localizations.permanentPleaseSelectCity,
                    listTitle: localizations.cityList,
                    controller: _guardCityController,
                    focusNode: _guardCityFocusNode,
                    nextFocusNode: _presentAddressDetailsFocusNode,
                    selector: (state) =>
                        (cityValue: state.guardCity, cityList: state.cityList, stateValue: state.guardState),
                    getInputValue: (value) => value.cityValue.value,
                    getItems: (value) => value.cityList.map((e) => e.name ?? '').toList(),
                    prerequisiteMet: (value) => value.stateValue.value.isNotEmpty,
                    prerequisiteErrorMessage: localizations.pleaseSelectStateFirst,
                    onChanged: (context, value) => context.read<GuardEntryCubit>().onCityChanged(value),
                  ),
                ],
              ),
            ),

            /// present address
            Container(
              decoration: BoxDecoration(
                color: context.colorScheme.onSurface.withValues(alpha: 0.1),
                border: Border.all(color: context.colorScheme.onPrimaryContainer.applyOpacity(0.3)),
                borderRadius: ShapeBorderRadius.small,
              ),
              padding: const EdgeInsets.all(Spacing.small),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: Spacing.medium,
                children: [
                  Align(
                    alignment: Alignment.centerLeft,
                    child: Text(
                      localizations.presentAddressLabel,
                      style: context.textTheme.titleMedium?.copyWith(color: context.colorScheme.primary),
                    ),
                  ),

                  BlocSelector<GuardEntryCubit, GuardEntryState, bool>(
                    selector: (state) => state.sameAsPermanentAddress,
                    builder: (context, sameAsPermanentAddress) {
                      return Row(
                        children: [
                          SizedBox(
                            height: 24,
                            width: 24,
                            child: Checkbox(
                              value: sameAsPermanentAddress,
                              side: BorderSide(color: context.colorScheme.onPrimaryContainer, width: 1.5),
                              activeColor: context.colorScheme.primary,
                              checkColor: context.colorScheme.onPrimary,
                              onChanged: (value) {
                                context.read<GuardEntryCubit>().onSameAsPermanentAddressChanged(value ?? false);
                              },
                            ),
                          ),
                          const Gap(Spacing.small),
                          Expanded(
                            child: Text(
                              localizations.sameAsPermanentAddress,
                              style: context.textTheme.bodyMedium,
                            ),
                          ),
                        ],
                      );
                    },
                  ),
                  ///present address
                  BlocSelector<GuardEntryCubit, GuardEntryState, bool>(
                    selector: (state) => state.sameAsPermanentAddress,
                    builder: (context, sameAsPermanentAddress) {
                      return IgnorePointer(
                        ignoring: sameAsPermanentAddress,
                        child: AnimatedOpacity(
                          duration: const Duration(milliseconds: 200),
                          opacity: sameAsPermanentAddress ? 0.6 : 1.0,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            spacing: Spacing.medium,
                            children: [
                              InputFieldDecoration(
                                labelText: localizations.addressLabel,
                                child: BlocSelector<GuardEntryCubit, GuardEntryState, AddressInput>(
                                  selector: (state) => state.presentAddressDetails,
                                  builder: (context, description) {
                                    return CommonTextField(
                                      controller: _presentAddressDetailsController,
                                      focusNode: _presentAddressDetailsFocusNode,
                                      enabled: !sameAsPermanentAddress,
                                      hintText: localizations.presentPleaseEnterAddress,
                                      onChanged: (value) =>
                                          context.read<GuardEntryCubit>().onPresentAddressDetailsChanged(value.trim()),
                                      onEditingComplete: () => _presentAddressCountryFocusNode.requestFocus(),
                                      errorText: description.displayError?.getErrorMessage(context),
                                    );
                                  },
                                ),
                              ),

                              ///present country
                              _LocationDropdownField<({ExtraInput countryValue, List<CountryModel> countryList})>(
                                enabled: !sameAsPermanentAddress,
                                labelText: localizations.country,
                                hintText: localizations.presentPleaseSelectCountry,
                                listTitle: localizations.countryList,
                                controller: _presentAddressCountryController,
                                focusNode: _presentAddressCountryFocusNode,
                                nextFocusNode: _presentAddressStateFocusNode,
                                selector: (state) => (countryValue: state.presentAddressCountry, countryList: state.countryList),
                                getInputValue: (value) => value.countryValue.value,
                                getItems: (value) => value.countryList.map((e) => e.name ?? '').toList(),
                                onChanged: (context, value) =>
                                    context.read<GuardEntryCubit>().onPresentAddressCountryChanged(value),
                                onSelectionComplete: (context, value) async {
                                  context.read<GuardEntryCubit>().onPresentCountryChangeClearData();
                                  if (_presentAddressStateController.text.isNotEmpty ||
                                      _presentAddressCityController.text.isNotEmpty) {
                                    _presentAddressStateController.clear();
                                    _presentAddressCityController.clear();
                                  }
                                  final stateEmpty = await context.read<GuardEntryCubit>().getPresentStateList(value);
                                  if (stateEmpty) {
                                    _presentAddressStateController.text = localizations.thisCountryHasNoState;
                                    _presentAddressCityController.text = localizations.thisStateHasNoCity;
                                  }
                                },
                              ),
                              _LocationDropdownField<
                                ({ExtraInput stateValue, List<StateModel> stateList, ExtraInput countryValue})
                              >(
                                enabled: !sameAsPermanentAddress,
                                labelText: localizations.state,
                                hintText: localizations.presentPleaseSelectState,
                                listTitle: localizations.stateList,
                                controller: _presentAddressStateController,
                                focusNode: _presentAddressStateFocusNode,
                                nextFocusNode: _presentAddressCityFocusNode,
                                selector: (state) => (
                                  stateValue: state.presentAddressState,
                                  stateList: state.presentStateList,
                                  countryValue: state.presentAddressCountry,
                                ),
                                getInputValue: (value) => value.stateValue.value,
                                getItems: (value) => value.stateList.map((e) => e.name ?? '').toList(),
                                prerequisiteMet: (value) => value.countryValue.value.isNotEmpty,
                                prerequisiteErrorMessage: localizations.pleaseSelectCountryFirst,
                                onChanged: (context, value) => context.read<GuardEntryCubit>().onPresentAddressStateChanged(value),
                                onSelectionComplete: (context, value) async {
                                  context.read<GuardEntryCubit>().onPresentStateChangeClearData();
                                  if (_presentAddressCityController.text.isNotEmpty) {
                                    _presentAddressCityController.clear();
                                  }
                                  final cityEmpty = await context.read<GuardEntryCubit>().getPresentCityList(value);
                                  if (cityEmpty) {
                                    _presentAddressCityController.text = localizations.thisStateHasNoCity;
                                  }
                                },
                              ),
                              _LocationDropdownField<({ExtraInput cityValue, List<CityModel> cityList, ExtraInput stateValue})>(
                                enabled: !sameAsPermanentAddress,
                                labelText: localizations.city,
                                hintText: localizations.presentPleaseSelectCity,
                                listTitle: localizations.cityList,
                                controller: _presentAddressCityController,
                                focusNode: _presentAddressCityFocusNode,
                                nextFocusNode: _nationalityFocusNode,
                                selector: (state) => (
                                  cityValue: state.presentAddressCity,
                                  cityList: state.presentCityList,
                                  stateValue: state.presentAddressState,
                                ),
                                getInputValue: (value) => value.cityValue.value,
                                getItems: (value) => value.cityList.map((e) => e.name ?? '').toList(),
                                prerequisiteMet: (value) => value.stateValue.value.isNotEmpty,
                                prerequisiteErrorMessage: localizations.pleaseSelectStateFirst,
                                onChanged: (context, value) => context.read<GuardEntryCubit>().onPresentAddressCityChanged(value),
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                ],
              ),
            ),

            /// nationality
            _LocationDropdownField<({ExtraInput countryValue, List<CountryModel> countryList})>(
              labelText: localizations.nationalityLabel,
              isRequired: true,
              hintText: localizations.enterNationality,
              listTitle: localizations.nationalityLabel,
              controller: _nationalityController,
              focusNode: _nationalityFocusNode,
              nextFocusNode: isEdit ? _leavePolicyFocusNode : _siteIdFocusNode,
              selector: (state) => (countryValue: state.nationality, countryList: state.countryList),
              getInputValue: (value) => value.countryValue.value,
              getItems: (value) => value.countryList.map((e) => e.nationality ?? '').toList(),
              onChanged: (context, value) => context.read<GuardEntryCubit>().onNationalityChanged(value),
            ),

            if (!isEdit) ...[
              /// siteId
              InputFieldDecoration(
                labelText: localizations.site,
                isRequired: true,
                child: BlocSelector<GuardEntryCubit, GuardEntryState, ({ExtraInput siteId, List<SiteData> siteList})>(
                  selector: (state) => (siteId: state.siteId, siteList: state.siteList),
                  builder: (context, value) {
                    final siteId = value.siteId;
                    List<SiteData> siteList = value.siteList;
                    final activeSites = siteList.where((e) => e.isActive == ActiveStatus.active.value).toList();
                    final selectedSite = activeSites.firstWhereOrNull((e) => e.id == siteId.value);

                    return CustomDropDown<SiteData>(
                      key: ValueKey(activeSites),
                      dropDownPadding: false,
                      items: activeSites,
                      focus: _siteIdFocusNode,
                      value: selectedSite,
                      isReadOnly: isEdit,
                      canPick: !isEdit,
                      itemModel: (site) => site?.name ?? '',
                      noDataText: localizations.noSiteAvailable,
                      onChanged: (site) {
                        _leavePolicyFocusNode.requestFocus();
                        context.read<GuardEntryCubit>().onSiteIdChanged(site?.id ?? '');
                      },
                      hintText: localizations.selectSite,
                    );
                  },
                ),
              ),
            ],

            /// leavePolicyId
            InputFieldDecoration(
              labelText: localizations.leavePolicy,
              isRequired: true,
              child: BlocSelector<GuardEntryCubit, GuardEntryState, ({ExtraInput leavePolicyId, List<LeavePolicyData> leavePolicyList})>(
                selector: (state) => (leavePolicyId: state.leavePolicyId, leavePolicyList: state.leavePolicyList),
                builder: (context, value) {
                  final leavePolicyId = value.leavePolicyId;
                  final leavePolicyList = value.leavePolicyList;
                  final selectedPolicy = leavePolicyList.firstWhereOrNull((e) => e.id == leavePolicyId.value);

                  return CustomDropDown<LeavePolicyData>(
                    key: ValueKey('${leavePolicyList.hashCode}_${selectedPolicy?.id}'),
                    dropDownPadding: false,
                    items: leavePolicyList,
                    focus: _leavePolicyFocusNode,
                    value: selectedPolicy,
                    itemModel: (policy) => policy?.policyName ?? '',
                    noDataText: localizations.noDataFound,
                    validator: (val) => leavePolicyId.getErrorMessage(context),
                    onChanged: (policy) async {
                      if (policy == null) return;

                      final cubit = context.read<GuardEntryCubit>();
                      final isEditMode = widget.args.moduleType == FormActionType.edit.value;

                      if (!isEditMode) {
                        _employeeIdFocusNode.requestFocus();
                        cubit.onLeavePolicyChanged(policy.id);
                        return;
                      }

                      if (policy.id == cubit.state.leavePolicyId.value) return;

                      FocusManager.instance.primaryFocus?.unfocus(disposition: UnfocusDisposition.scope);

                      final guardId = widget.args.id ?? '';
                      if (guardId.isEmpty) return;

                        _showLoading(context);
                        try {
                          final canChangeRes = await cubit.canChangeLeavePolicy(guardId);
                          if (context.mounted) _hideLoading(context);

                          if (!canChangeRes.canChange) {
                            if (context.mounted) {
                              showErrorMessage(
                                context: context,
                                content: canChangeRes.message ?? 'Cannot change leave policy at this time.',
                              );
                            }
                            return;
                          }

                          if (!context.mounted) return;
                          _showLoading(context);
                          final previewRes = await cubit.changeLeavePolicyPreview(
                            guardId: guardId,
                            newPolicyId: policy.id,
                          );
                          if (context.mounted) _hideLoading(context);

                          if (!context.mounted) return;

                          FocusManager.instance.primaryFocus?.unfocus(disposition: UnfocusDisposition.scope);
                          final confirmedOverrides = await showDialog<List<LeaveBalanceOverride>>(
                            context: context,
                            barrierDismissible: false,
                            builder: (dialogCtx) => ChangeLeavePolicyDialog(
                              newPolicyName: policy.policyName,
                              preview: previewRes,
                              onCancel: () => Navigator.of(dialogCtx).pop(),
                              onConfirm: (overrides) => Navigator.of(dialogCtx).pop(overrides),
                            ),
                          );

                          if (confirmedOverrides != null && context.mounted) {
                            _showLoading(context);
                            final success = await cubit.confirmLeavePolicyChange(
                              guardId: guardId,
                              request: ConfirmLeavePolicyRequest(
                                newPolicyId: policy.id,
                                leaveBalanceOverrides: confirmedOverrides,
                              ),
                            );
                            if (context.mounted) _hideLoading(context);

                            if (success && context.mounted) {
                              cubit.onLeavePolicyChanged(policy.id);
                            }
                          }
                        } catch (e) {
                          if (context.mounted) _hideLoading(context);
                          if (context.mounted) {
                            showErrorMessage(
                              context: context,
                              content: e.toString(),
                            );
                          }
                        }
                    },
                    hintText: '${localizations.select} ${localizations.leavePolicy}',
                  );
                },
              ),
            ),

            /// employee ID
            InputFieldDecoration(
              labelText: localizations.employeeIdLabel,
              child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                selector: (state) => state.employeeId,
                builder: (context, employeeIdInput) {
                  return CommonTextField(
                    controller: _employeeIdController,
                    focusNode: _employeeIdFocusNode,
                    hintText: localizations.enterEmployeeId,
                    textInputAction: TextInputAction.next,
                    onChanged: (value) => context.read<GuardEntryCubit>().onEmployeeIdChanged(value),
                    onEditingComplete: () => _joinDateFocusNode.requestFocus(),
                    errorText: employeeIdInput.getErrorMessage(context),
                  );
                },
              ),
            ),

            ///join date
            InputFieldDecoration(
              labelText: localizations.joinDate,
              isRequired: true,
              child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                selector: (state) => state.joinDate,
                builder: (context, joinDate) {
                  return CommonTextField(
                    controller: _joinDateController,
                    hintText: localizations.hintJoinDate,
                    readOnly: true,
                    enabled: !isEdit,
                    focusNode: _joinDateFocusNode,
                    suffixIcon: Icon(Icons.calendar_month, color: context.colorScheme.onSurface),
                    onTap: isEdit
                        ? null
                        : () async {
                            await pickDate(
                              context: context,
                              controller: _joinDateController,
                              isDob: false,
                              onChanged: (date) {
                                context.read<GuardEntryCubit>().onJoinDateChanged(date);
                                // After join date, move to passport number
                                _passportNumberFocusNode.requestFocus();
                              },
                            );
                          },
                    onChanged: (value) => context.read<GuardEntryCubit>().onJoinDateChanged(value),
                    errorText: joinDate.getErrorMessage(context),
                  );
                },
              ),
            ),

            /// Passport Number & Expiry Date
            InputFieldDecoration(
              labelText: localizations.passportNumber,
              child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                selector: (state) => state.passportNumber,
                builder: (context, passportNumber) {
                  return CommonTextField(
                    controller: _passportNumberController,
                    focusNode: _passportNumberFocusNode,
                    hintText: localizations.enterPassportNumber,
                    textInputAction: TextInputAction.next,
                    textCapitalization: TextCapitalization.characters,
                    inputFormatters: [
                      FilteringTextInputFormatter.allow(RegExp(r'[A-Za-z0-9]')),
                      UpperCaseTextFormatter(),
                    ],
                    onChanged: (value) => context.read<GuardEntryCubit>().onPassportNumberChanged(value),
                    onEditingComplete: () => _passportExpiryDateFocusNode.requestFocus(),
                    errorText: passportNumber.getErrorMessage(context),
                  );
                },
              ),
            ),
            InputFieldDecoration(
              labelText: localizations.passportExpiryDate,
              isRequired: context.select<GuardEntryCubit, bool>((cubit) => cubit.state.passportNumber.value.trim().isNotEmpty),
              child: BlocSelector<GuardEntryCubit, GuardEntryState, ExpiryDateInput>(
                selector: (state) => state.passportExpiryDate,
                builder: (context, passportExpiryDate) {
                  return CommonTextField(
                    controller: _passportExpiryDateController,
                    hintText: localizations.selectDate,
                    readOnly: true,
                    focusNode: _passportExpiryDateFocusNode,
                    suffixIcon: Icon(Icons.calendar_month, color: context.colorScheme.onSurface),
                    onTap: () async {
                      await pickDate(
                        context: context,
                        controller: _passportExpiryDateController,
                        isDob: false,
                        isExpiryDate: true,
                        onChanged: (date) {
                          context.read<GuardEntryCubit>().onPassportExpiryDateChanged(date);
                          _civilIdFocusNode.requestFocus();
                        },
                      );
                    },
                    onChanged: (value) => context.read<GuardEntryCubit>().onPassportExpiryDateChanged(value),
                    errorText: passportExpiryDate.getErrorMessage(context, fieldName: localizations.passportExpiryDate),
                  );
                },
              ),
            ),

            /// civilId & civilIdExpiryDate
            InputFieldDecoration(
              labelText: localizations.civilIdLabel,
              child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                selector: (state) => state.civilId,
                builder: (context, civilId) {
                  final civilIdErrorText = () {
                    if (civilId.value.isNotEmpty && !civilIdPattern.hasMatch(civilId.value)) {
                      return localizations.invalidCivilIdLength;
                    }
                    return civilId.getErrorMessage(context);
                  }();
                  return CommonTextField(
                    inputFormatters: [
                      FilteringTextInputFormatter.digitsOnly,
                      LengthLimitingTextInputFormatter(12),
                    ],
                    keyboardType: TextInputType.number,
                    controller: _civilIdController,
                    focusNode: _civilIdFocusNode,
                    hintText: localizations.enterCivilId,
                    textInputAction: TextInputAction.next,
                    onChanged: (value) => context.read<GuardEntryCubit>().onCivilIdChanged(value),
                    onEditingComplete: () => _civilIdExpiryDateFocusNode.requestFocus(),
                    errorText: civilIdErrorText,
                  );
                },
              ),
            ),
            InputFieldDecoration(
              labelText: localizations.civilIdExpiryDateLabel,
              isRequired: context.select<GuardEntryCubit, bool>((cubit) => cubit.state.civilId.value.trim().isNotEmpty),
              child: BlocSelector<GuardEntryCubit, GuardEntryState, ExpiryDateInput>(
                selector: (state) => state.civilIdExpiryDate,
                builder: (context, civilIdExpiryDate) {
                  return CommonTextField(
                    controller: _civilIdExpiryDateController,
                    hintText: localizations.selectDate,
                    readOnly: true,
                    focusNode: _civilIdExpiryDateFocusNode,
                    suffixIcon: Icon(Icons.calendar_month, color: context.colorScheme.onSurface),
                    onTap: () async {
                      await pickDate(
                        context: context,
                        controller: _civilIdExpiryDateController,
                        isDob: false,
                        isExpiryDate: true,
                        onChanged: (date) {
                          context.read<GuardEntryCubit>().onCivilIdExpiryDateChanged(date);
                          _drivingLicenceNumberFocusNode.requestFocus();
                        },
                      );
                    },
                    onChanged: (value) => context.read<GuardEntryCubit>().onCivilIdExpiryDateChanged(value),
                    errorText: civilIdExpiryDate.getErrorMessage(context, fieldName: localizations.civilIdExpiryDateLabel),
                  );
                },
              ),
            ),

            BlocSelector<GuardEntryCubit, GuardEntryState, bool>(
              selector: (state) => state.civilIdOrPassportValid,
              builder: (context, isValid) {
                if (isValid) return const SizedBox.shrink();
                return Container(
                  width: double.infinity,
                  decoration: const BoxDecoration(borderRadius: ShapeBorderRadius.medium),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    spacing: Spacing.normal,
                    children: [
                      const Icon(Icons.warning_amber_rounded, size: 22, color: Color(0xFFE61C53)),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          spacing: 4,
                          children: [
                            Text(
                              localizations.civilIdOrPassportRequiredError,
                              style: context.textTheme.bodyMedium?.copyWith(
                                color: const Color(0xFFE61C53),
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                );
              },
            ),


            /// Driving Licence & Expiry Date
            InputFieldDecoration(
              labelText: localizations.drivingLicenceNumber,
              child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                selector: (state) => state.drivingLicenceNumber,
                builder: (context, drivingLicenceNumber) {
                  return CommonTextField(
                    controller: _drivingLicenceNumberController,
                    focusNode: _drivingLicenceNumberFocusNode,
                    hintText: localizations.enterDrivingLicenceNumber,
                    textInputAction: TextInputAction.next,
                    textCapitalization: TextCapitalization.characters,
                    inputFormatters: [
                      FilteringTextInputFormatter.allow(RegExp(r'[A-Za-z0-9\- ]')),
                      UpperCaseTextFormatter(),
                    ],
                    onChanged: (value) => context.read<GuardEntryCubit>().onDrivingLicenceNumberChanged(value),
                    onEditingComplete: () => _drivingLicenceExpiryDateFocusNode.requestFocus(),
                    errorText: drivingLicenceNumber.getErrorMessage(context),
                  );
                },
              ),
            ),
            InputFieldDecoration(
              labelText: localizations.drivingLicenceExpiryDate,
              child: BlocSelector<GuardEntryCubit, GuardEntryState, ExpiryDateInput>(
                selector: (state) => state.drivingLicenceExpiryDate,
                builder: (context, drivingLicenceExpiryDate) {
                  return CommonTextField(
                    controller: _drivingLicenceExpiryDateController,
                    hintText: localizations.selectDate,
                    readOnly: true,
                    focusNode: _drivingLicenceExpiryDateFocusNode,
                    suffixIcon: Icon(Icons.calendar_month, color: context.colorScheme.onSurface),
                    onTap: () async {
                      await pickDate(
                        context: context,
                        controller: _drivingLicenceExpiryDateController,
                        isDob: false,
                        isExpiryDate: true,
                        onChanged: (date) {
                          context.read<GuardEntryCubit>().onDrivingLicenceExpiryDateChanged(date);
                          _qualificationFocusNode.requestFocus();
                        },
                      );
                    },
                    onChanged: (value) => context.read<GuardEntryCubit>().onDrivingLicenceExpiryDateChanged(value),
                    errorText: drivingLicenceExpiryDate.getErrorMessage(context, fieldName: localizations.drivingLicenceExpiryDate),
                  );
                },
              ),
            ),


            /// Qualification & Experience
            InputFieldDecoration(
              labelText: localizations.qualification,
              child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                selector: (state) => state.qualification,
                builder: (context, qualification) {
                  return CommonTextField(
                    controller: _qualificationController,
                    focusNode: _qualificationFocusNode,
                    hintText: localizations.enterQualification,
                    textInputAction: TextInputAction.next,
                    onChanged: (value) => context.read<GuardEntryCubit>().onQualificationChanged(value),
                    onEditingComplete: () => _experienceFocusNode.requestFocus(),
                    errorText: qualification.getErrorMessage(context),
                  );
                },
              ),
            ),
            InputFieldDecoration(
              labelText: localizations.experience,
              child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                selector: (state) => state.experience,
                builder: (context, experience) {
                  return CommonTextField(
                    controller: _experienceController,
                    focusNode: _experienceFocusNode,
                    hintText: localizations.enterExperience,
                    keyboardType: TextInputType.number,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                    textInputAction: TextInputAction.next,
                    onChanged: (value) => context.read<GuardEntryCubit>().onExperienceChanged(value),
                    onEditingComplete: () => _selfieReminderIntervalFocusNode.requestFocus(),
                    errorText: experience.getErrorMessage(context),
                  );
                },
              ),
            ),

            /// selfieReminderInterval
            InputFieldDecoration(
              labelText: localizations.selfieReminderIntervalLabel,
              child: BlocSelector<GuardEntryCubit, GuardEntryState, ExtraInput>(
                selector: (state) => state.selfieReminderInterval,
                builder: (context, selfieReminderInterval) {
                  return CommonTextField(
                    controller: _selfieReminderIntervalController,
                    focusNode: _selfieReminderIntervalFocusNode,
                    hintText: localizations.enterSelfieReminderInterval,
                    keyboardType: TextInputType.number,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                    textInputAction: TextInputAction.next,
                    onChanged: (value) => context.read<GuardEntryCubit>().onSelfieReminderIntervalChanged(value),
                    onEditingComplete: () => FocusScope.of(context).unfocus(),
                    errorText: selfieReminderInterval.getErrorMessage(context),
                  );
                },
              ),
            ),

            ///week off
            InputFieldDecoration(
              labelText: localizations.weekOff,
              child: BlocBuilder<GuardEntryCubit, GuardEntryState>(
                buildWhen: (previous, current) => previous.weekOffDays != current.weekOffDays,
                builder: (context, state) {
                  final days = [
                    localizations.sunday,
                    localizations.monday,
                    localizations.tuesday,
                    localizations.wednesday,
                    localizations.thursday,
                    localizations.friday,
                    localizations.saturday,
                  ];
                  return DecoratedBox(
                    decoration: BoxDecoration(
                      color: context.colorScheme.surfaceContainerHighest,
                      borderRadius: ShapeBorderRadius.small,
                    ),
                    child: Padding(
                      padding: const EdgeInsets.all(Spacing.normal),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            localizations.employeeWeekOffHint,
                            style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurfaceVariant),
                          ),
                          const Gap(Spacing.small),
                          Wrap(
                            spacing: Spacing.small,
                            runSpacing: Spacing.small,
                            children: List.generate(
                              days.length,
                              (index) => InkWell(
                                onTap: () {
                                  final newList = List<int>.from(state.weekOffDays);
                                  if (!newList.contains(index)) {
                                    newList.add(index);
                                  } else {
                                    newList.remove(index);
                                  }
                                  newList.sort();
                                  context.read<GuardEntryCubit>().onWeekOffDaysChanged(newList);
                                },
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    SizedBox(
                                      height: 24,
                                      width: 24,
                                      child: Checkbox(
                                        value: state.weekOffDays.contains(index),
                                        side: BorderSide(color: context.colorScheme.onPrimaryContainer, width: 1.5),
                                        activeColor: context.colorScheme.primary,
                                        checkColor: context.colorScheme.onPrimary,
                                        onChanged: (value) {
                                          final newList = List<int>.from(state.weekOffDays);
                                          if (value == true) {
                                            if (!newList.contains(index)) newList.add(index);
                                          } else {
                                            newList.remove(index);
                                          }
                                          newList.sort();
                                          context.read<GuardEntryCubit>().onWeekOffDaysChanged(newList);
                                        },
                                      ),
                                    ),
                                    const Gap(Spacing.xSmall),
                                    Text(days[index], style: context.textTheme.bodyMedium),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),

            InputFieldDecoration(
              labelText: localizations.canReturnAssets,
              child: BlocSelector<GuardEntryCubit, GuardEntryState, bool>(
                selector: (state) => state.assetReturnEnabled,
                builder: (context, assetReturnEnabled) {
                  return DecoratedBox(
                    decoration: BoxDecoration(
                      color: context.colorScheme.surfaceContainerHighest,
                      borderRadius: ShapeBorderRadius.small,
                    ),
                    child: Padding(
                      padding: const EdgeInsets.all(Spacing.normal),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.center,
                        children: [
                          Expanded(
                            child: Text(
                              localizations.canReturnAssetsNote,
                              style: context.textTheme.bodySmall?.copyWith(
                                color: context.colorScheme.onSurfaceVariant,
                              ),
                            ),
                          ),
                          const Gap(Spacing.normal),
                          CustomSwitch(
                            value: assetReturnEnabled,
                            thumbColor: context.colorScheme.onPrimary,
                            activeTrackColor: context.colorScheme.primary,
                            inactiveTrackColor: context.colorScheme.onSurface.applyOpacity(0.2),
                            onChanged: (value) =>
                                context.read<GuardEntryCubit>().onAssetReturnEnabledChanged(value),
                          ),
                        ],
                      ),
                    ),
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
                    onEditingComplete: () => FocusScope.of(context).unfocus(),
                    errorText: notes.getErrorMessage(context),
                    maxLength: 250,
                    maxLines: 5,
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
                  labelText: localizations.employeeDocuments,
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
                          onAddMoreDocuments: () => _pickGuardDocuments(context, currentFileCount: filePathList.length),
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
                          onTap: () => _pickGuardDocuments(context, currentFileCount: filePathList.length),
                          textInputAction: TextInputAction.done,
                        ),
                );
              },
            ),
          ],
        ),
      ), // close AutofillGroup
    ); // close BlocListener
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
    bool isExpiryDate = false,
    required void Function(String formattedDate) onChanged,
  }) async {
    final commonRepository = context.read<CommonRepository>();
    final timezone = commonRepository.getCompanyTimeZone();

    final today = getTimezoneCurrentDate(timezone);
    final todayStart = DateTime(today.year, today.month, today.day);

    final firstDate = isExpiryDate ? todayStart : DateTime(1950);

    final maxDate = isDob
        ? DateTime(today.year - 18, today.month, today.day) // 18+ for DOB
        : isExpiryDate
            ? DateTime(today.year + 20, today.month, today.day) // 20 years for expiry dates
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

  void _showLoading(BuildContext context) {
    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => const PopScope(
        canPop: false,
        child: Center(child: CircularProgressIndicator()),
      ),
    );
  }

  void _hideLoading(BuildContext context) {
    Navigator.of(context).pop();
  }
}

class _LocationDropdownField<T> extends StatelessWidget {
  final String labelText;
  final String hintText;
  final String listTitle;
  final TextEditingController controller;
  final FocusNode focusNode;
  final FocusNode? nextFocusNode;
  final T Function(GuardEntryState state) selector;
  final String Function(T value) getInputValue;
  final List<String> Function(T value) getItems;
  final void Function(BuildContext context, String value) onChanged;
  final Future<void> Function(BuildContext context, String value)? onSelectionComplete;
  final bool Function(T value) prerequisiteMet;
  final String? prerequisiteErrorMessage;
  final bool isRequired;
  final bool enabled;

  const _LocationDropdownField({
    required this.labelText,
    required this.hintText,
    required this.listTitle,
    required this.controller,
    required this.focusNode,
    this.nextFocusNode,
    required this.selector,
    required this.getInputValue,
    required this.getItems,
    required this.onChanged,
    this.onSelectionComplete,
    this.prerequisiteMet = _defaultPrerequisiteMet,
    this.prerequisiteErrorMessage,
    this.isRequired = false,
    this.enabled = true,
  });

  static bool _defaultPrerequisiteMet(dynamic _) => true;

  @override
  Widget build(BuildContext context) {
    return InputFieldDecoration(
      labelText: labelText,
      isRequired: isRequired,
      child: BlocSelector<GuardEntryCubit, GuardEntryState, T>(
        selector: selector,
        builder: (context, stateValue) {
          final inputValue = getInputValue(stateValue);
          final items = getItems(stateValue);
          return CommonTextField(
            controller: controller,
            focusNode: focusNode,
            readOnly: true,
            enabled: enabled,
            hintText: hintText,
            onTap: () async {
              if (!prerequisiteMet(stateValue)) {
                if (prerequisiteErrorMessage != null) {
                  showErrorMessage(context: context, content: prerequisiteErrorMessage!);
                }
                return;
              }
              context
                  .push(
                    '${context.currentPath}/common-list',
                    extra: CommonListArgs(data: items, title: listTitle, selectedItem: inputValue),
                  )
                  .then((value) async {
                    if (value != null && context.mounted) {
                      final strValue = value.toString();
                      onChanged(context, strValue);
                      controller.text = strValue;
                      if (onSelectionComplete != null) {
                        await onSelectionComplete!(context, strValue);
                      }
                      nextFocusNode?.requestFocus();
                    }
                  });
            },
            textInputAction: TextInputAction.next,
            onChanged: (val) => onChanged(context, val),
          );
        },
      ),
    );
  }
}

class _GuardProfilePicker extends StatelessWidget {
  const _GuardProfilePicker({required this.localPath, required this.profileImage});

  final String? localPath;
  final dynamic profileImage;

  @override
  Widget build(BuildContext context) {
    final rawImage = profileImage?.toString();
    final imageUrl = rawImage.isNullOrEmpty
        ? null
        : '${AppEnvironment.fromDartEnvironment().imageBaseUrl}$rawImage';
    return Center(
      child: SizedBox(
        width: 112,
        height: 108,
        child: Stack(
          clipBehavior: Clip.none,
          children: [
            ClipOval(
              child: localPath != null
                  ? _LocalProfileImage(path: localPath!)
                  : imageUrl != null
                  ? NetworkImageBuilder(
                      imageUrl: imageUrl,
                      width: 108,
                      height: 108,
                      fit: BoxFit.cover,
                      placeholderBuilder: (_) => const UserAvatar(),
                    )
                  : const SizedBox(width: 108, height: 108, child: UserAvatar()),
            ),
            Positioned(
              right: 0,
              bottom: 0,
              child: IconButton.filled(
                style: IconButton.styleFrom(
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  minimumSize: const Size(42, 42),
                  padding: const EdgeInsets.all(6),
                  visualDensity: VisualDensity.compact,
                ),
                onPressed: () async {
                  final file = await ImagePicker().pickImage(source: ImageSource.gallery);
                  if (file != null && context.mounted) {
                    context.read<GuardEntryCubit>().setLocalProfile(file.path);
                  }
                },
                icon: const Icon(Icons.camera_alt_outlined, size: 20),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Shows a picked profile photo on web and mobile. [XFile] blob paths work in the browser.
class _LocalProfileImage extends StatefulWidget {
  const _LocalProfileImage({required this.path});

  final String path;

  @override
  State<_LocalProfileImage> createState() => _LocalProfileImageState();
}

class _LocalProfileImageState extends State<_LocalProfileImage> {
  late Future<Uint8List> _bytes;

  @override
  void initState() {
    super.initState();
    _bytes = XFile(widget.path).readAsBytes();
  }

  @override
  void didUpdateWidget(covariant _LocalProfileImage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.path != widget.path) {
      _bytes = XFile(widget.path).readAsBytes();
    }
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<Uint8List>(
      future: _bytes,
      builder: (context, snapshot) {
        final bytes = snapshot.data;
        if (bytes == null) {
          return const SizedBox(width: 108, height: 108, child: UserAvatar());
        }
        return Image.memory(bytes, width: 108, height: 108, fit: BoxFit.cover, gaplessPlayback: true);
      },
    );
  }
}
