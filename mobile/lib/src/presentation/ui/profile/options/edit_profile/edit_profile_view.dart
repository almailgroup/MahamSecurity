import 'dart:io';
import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';

import 'package:flutter/foundation.dart';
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
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_circle_icon.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/change_credential/change_credential_args.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/change_credential/change_credential_screen.dart'
    show ChangeCredentialResult;
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/logic/edit_profile_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/logic/edit_profile_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/qr_attendance/front_camera_capture_view.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/face_detection_helper.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'package:security_saas/src/utils/log.dart';

class EditProfileView extends StatelessWidget {
  const EditProfileView({super.key});

  void _onStatusChanged(BuildContext context, EditProfileState state) {
    if (state.status case ProgressStatusSuccess<bool>(:final result)) {
      if (result) {
        final message = state.updatedProfileImage
            ? context.localizations.profileImageUpdatedSuccessfully
            : context.localizations.profileUpdatedSuccessfully;
        showSuccessMessage(context: context, content: message);
      } else {
        showSuccessMessage(context: context, content: context.localizations.profileUpdateRequestSentSuccessfully);
      }
    } else if (state.status case ProgressStatusFailed(:final error)) {
      // API failures are shown by AppBlocObserver using the server's field messages.
      // This listener only covers unexpected non-API errors, so the raw exception
      // object is not printed over those messages.
      if (error is! BaseException) {
        showErrorMessage(context: context, content: context.localizations.unknownErrorDescription);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => EditProfileCubit(
        const EditProfileState(),
        userRepository: RepositoryProvider.of(context),
        amazonRepository: RepositoryProvider.of(context),
        commonRepository: RepositoryProvider.of(context),
        authRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: BlocListener<EditProfileCubit, EditProfileState>(
        listenWhen: (previous, current) => previous.status != current.status,
        listener: _onStatusChanged,
        child: const _EditProfileView(),
      ),
    );
  }
}

class _EditProfileView extends StatefulWidget {
  const _EditProfileView();

  @override
  State<_EditProfileView> createState() => _EditProfileViewState();
}

class _EditProfileViewState extends State<_EditProfileView> {
  Future<bool> detectFaceInImage(String takePicPath) async {
    final hasFace = await FaceDetectionHelper.imageContainsFace(takePicPath);

    Log.debug('hasFace===>$hasFace');

    if (!hasFace && mounted) {
      showErrorMessage(
        context: context,
        content: context.localizations.faceNotDetectedPleaseUploadAProfileWithYourFace,
      );
      return true;
    }

    return false;
  }

  Future<void> _captureProfilePhotoFromFrontCamera({required UserData? userData, required UserType? userType}) async {
    XFile? image;
    if (kIsWeb) {
      image = await ImagePicker().pickImage(source: ImageSource.camera, preferredCameraDevice: CameraDevice.front);
    } else {
      image = await Navigator.of(
        context,
      ).push<XFile?>(MaterialPageRoute(fullscreenDialog: true, builder: (_) => const FrontCameraCaptureView()));
    }

    if (image == null || !mounted) return;

    await context.read<EditProfileCubit>().onProfileImageCaptured(
      image.path,
      originalData: userData,
      userType: userType,
      detectFaceInImage: detectFaceInImage,
    );
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final userType = context.read<UserProfileBloc>().state.data?.userType;
      if (userType == UserType.company.value || userType == UserType.companyRole.value) return;
      context.read<EditProfileCubit>().getCountryList();
    });
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);

    return Scaffold(
      appBar: CustomAppBar(title: AppLocalizations.of(context).userProfile),
      body: BlocBuilder<EditProfileCubit, EditProfileState>(
        builder: (context, state) {
          return RefreshIndicator(
            onRefresh: () async {
              context.read<UserProfileBloc>().add(const FetchUserProfile());
              // Wait briefly for the fetch to kick off
              await Future<void>.delayed(const Duration(milliseconds: 500));
            },
            child: SingleChildScrollView(
              physics: const AlwaysScrollableScrollPhysics(),
              child: Padding(
                padding: PaddingValue.large.copyWith(bottom: context.bottomPadding),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    Center(
                      child: Stack(
                        children: [
                          Container(
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              border: Border.all(color: colorScheme.onSecondaryContainer),
                            ),
                            child: ClipOval(
                              child: (userData?.profileImage ?? '').isNotEmpty
                                  ? NetworkImageBuilder(
                                      imageUrl:
                                          '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${userData?.profileImage}',
                                      height: 96,
                                      width: 96,
                                      fit: BoxFit.cover,
                                      placeholderBuilder: (context) => const UserAvatar(),
                                    )
                                  : state.selectedImage.isEmpty
                                  ? Container(
                                      height: 96,
                                      width: 96,
                                      color: colorScheme.primary,
                                      child: Center(
                                        child: Text(
                                          (userData?.name ?? '-').toDefaultProfile(),
                                          style: textTheme.headlineMedium?.copyWith(color: colorScheme.onPrimary),
                                        ),
                                      ),
                                    )
                                  : FutureBuilder<Uint8List>(
                                      future: File(state.selectedImage).readAsBytes(),
                                      builder: (context, snapshot) {
                                        if (snapshot.connectionState == ConnectionState.waiting) {
                                          return const SizedBox(
                                            height: 96,
                                            width: 96,
                                            child: Center(child: CircularProgressIndicator()),
                                          );
                                        }
                                        if (snapshot.hasData && snapshot.data != null) {
                                          return Image.memory(snapshot.data!, fit: BoxFit.cover, height: 96, width: 96);
                                        }
                                        return const SizedBox.shrink();
                                      },
                                    ),
                            ),
                          ),
                          Visibility(
                            visible: {UserType.companyRole}.contains(userType)
                                ? (rolePermissionList.contains(RolePermissionEnum.companyProfileUpdate.key))
                                : true,
                            child: Positioned(
                              top: 58,
                              left: 58,
                              child: InkWell(
                                onTap: () {
                                  onPickPhotos(
                                    context,
                                    onTapCamera: () {
                                      context.pop();
                                      cameraPermission(context, () async {
                                        await _captureProfilePhotoFromFrontCamera(userData: userData, userType: userType);
                                      });
                                    },
                                    onTapGallery: () {
                                      context.pop();
                                      storagePermission(context, () async {
                                        await context.read<EditProfileCubit>().onPickImageRequested(
                                          ImageSource.gallery,
                                          userData?.profileImage ?? '',
                                          originalData: userData,
                                          userType: userType,
                                          detectFaceInImage: detectFaceInImage,
                                        );
                                      });
                                    },
                                  );
                                },
                                child: Container(
                                  decoration: BoxDecoration(
                                    color: Colors.transparent,
                                    borderRadius: ShapeBorderRadius.large,
                                    border: Border.all(color: colorScheme.surface, width: 2),
                                  ),
                                  child: CommonCircularIcon(
                                    dimension: 36,
                                    foregroundColor: colorScheme.primary,
                                    backgroundColor: colorScheme.onPrimary,
                                    icon: SvgIcons.icnCamera,
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const Gap(Spacing.medium),
                    Text(userData?.name ?? '', style: context.textTheme.headlineMedium),
                    Text(userData?.email ?? ''),
                    const Gap(Spacing.large),
                    const _EditProfileForm(),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

class _EditProfileForm extends StatefulWidget {
  const _EditProfileForm();

  @override
  State<_EditProfileForm> createState() => _EditProfileFormState();
}

class _EditProfileFormState extends State<_EditProfileForm> {
  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  late MobileNumberController _mobileController;
  final _dobController = TextEditingController();
  final _nationalityController = TextEditingController();
  final _heightController = TextEditingController();
  final _weightController = TextEditingController();
  final _experienceController = TextEditingController();
  final _qualificationController = TextEditingController();
  final _civilIdController = TextEditingController();
  final _civilIdExpiryController = TextEditingController();
  final _passportController = TextEditingController();
  final _passportExpiryController = TextEditingController();
  final _drivingLicenceController = TextEditingController();
  final _drivingLicenceExpiryController = TextEditingController();

  String _selectedGender = '';

  late final FocusNode _fullNameFocusNode;
  late final FocusNode _emailFocusNode;
  late final FocusNode _mobileFocusNode;
  late final FocusNode _dobFocusNode;
  late final FocusNode _genderFocusNode;
  late final FocusNode _nationalityFocusNode;
  late final FocusNode _heightFocusNode;
  late final FocusNode _weightFocusNode;
  late final FocusNode _qualificationFocusNode;
  late final FocusNode _experienceFocusNode;
  late final FocusNode _civilIdFocusNode;
  late final FocusNode _civilIdExpiryFocusNode;
  late final FocusNode _passportFocusNode;
  late final FocusNode _passportExpiryFocusNode;
  late final FocusNode _drivingLicenceFocusNode;
  late final FocusNode _drivingLicenceExpiryFocusNode;

  @override
  void initState() {
    super.initState();
    _fullNameFocusNode = FocusNode();
    _emailFocusNode = FocusNode();
    _mobileFocusNode = FocusNode();
    _dobFocusNode = FocusNode();
    _genderFocusNode = FocusNode();
    _nationalityFocusNode = FocusNode();
    _heightFocusNode = FocusNode();
    _weightFocusNode = FocusNode();
    _qualificationFocusNode = FocusNode();
    _experienceFocusNode = FocusNode();
    _civilIdFocusNode = FocusNode();
    _civilIdExpiryFocusNode = FocusNode();
    _passportFocusNode = FocusNode();
    _passportExpiryFocusNode = FocusNode();
    _drivingLicenceFocusNode = FocusNode();
    _drivingLicenceExpiryFocusNode = FocusNode();

    final userData = context.read<UserProfileBloc>().state.data;
    if (userData != null) {
      _populateFromUserData(userData);
    }
  }

  /// Populates all form controllers and syncs cubit state from [userData].
  /// Called on first load and whenever profile data is refreshed remotely.
  void _populateFromUserData(UserData userData) {
    _nameController.text = userData.name;
    setMobileNumber(userData.mobile ?? '');
    _emailController.text = userData.email;
    _selectedGender = userData.gender?.capitalize ?? userData.guardDetails?.gender?.capitalize ?? 'Male';
    _dobController.text =
        userData.dateOfBirth?.dateFormat('yyyy-MM-dd') ??
        userData.guardDetails?.dateOfBirth?.dateFormat('yyyy-MM-dd') ??
        '';
    _heightController.text = userData.height ?? userData.guardDetails?.height ?? '';
    _weightController.text = userData.weight ?? userData.guardDetails?.weight ?? '';

    if (userData.guardDetails != null) {
      final gd = userData.guardDetails!;
      final countryList = context.read<EditProfileCubit>().state.countryList;
      final country = countryList.firstWhereOrNull((e) => e.id == gd.nationality);
      _nationalityController.text = country?.nationality ?? gd.nationality ?? '';
      _experienceController.text = gd.experience?.toString() ?? '';
      _qualificationController.text = gd.qualification ?? '';
      _civilIdController.text = gd.civilId ?? '';
      _passportController.text = gd.passportNumber ?? '';
      _drivingLicenceController.text = gd.drivingLicence ?? '';

      if (gd.dateOfBirth != null) {
        _dobController.text = _formatDate(gd.dateOfBirth!);
      }
      if (gd.civilIdExpiryDate != null) {
        _civilIdExpiryController.text = _formatDate(gd.civilIdExpiryDate!);
      }
      if (gd.passportExpiryDate != null) {
        _passportExpiryController.text = _formatDate(gd.passportExpiryDate!);
      }
      if (gd.drivingLicenceExpiryDate != null) {
        _drivingLicenceExpiryController.text = _formatDate(gd.drivingLicenceExpiryDate!);
      }
    }

    final cubit = context.read<EditProfileCubit>();
    cubit.onNameChanged(_nameController.text);
    cubit.onEmailChanged(_emailController.text);
    cubit.onMobileChanged(_mobileController.controller.text, _mobileController.country.phoneDetail);
    cubit.onGenderChanged(_selectedGender);
    cubit.onDateOfBirthChanged(_dobController.text);
    cubit.onHeightChanged(_heightController.text);
    cubit.onWeightChanged(_weightController.text);
    cubit.onNationalityChanged(_nationalityController.text);
    cubit.onExperienceChanged(_experienceController.text);
    cubit.onQualificationChanged(_qualificationController.text);
    cubit.onCivilIdChanged(_civilIdController.text);
    cubit.onCivilIdExpiryDateChanged(_civilIdExpiryController.text);
    cubit.onPassportNumberChanged(_passportController.text);
    cubit.onPassportExpiryDateChanged(_passportExpiryController.text);
    cubit.onDrivingLicenceChanged(_drivingLicenceController.text);
    cubit.onDrivingLicenceExpiryDateChanged(_drivingLicenceExpiryController.text);

    if (mounted) setState(() {});
  }

  String _formatDate(String isoString) {
    final date = DateTime.tryParse(isoString);
    if (date != null) return DateFormat('yyyy-MM-dd').format(date);
    return isoString;
  }

  @override
  void dispose() {
    _nameController.dispose();
    _mobileController.controller.dispose();
    _dobController.dispose();
    _nationalityController.dispose();
    _heightController.dispose();
    _weightController.dispose();
    _experienceController.dispose();
    _qualificationController.dispose();
    _civilIdController.dispose();
    _civilIdExpiryController.dispose();
    _passportController.dispose();
    _passportExpiryController.dispose();
    _drivingLicenceController.dispose();
    _drivingLicenceExpiryController.dispose();

    _fullNameFocusNode.dispose();
    _emailFocusNode.dispose();
    _mobileFocusNode.dispose();
    _dobFocusNode.dispose();
    _genderFocusNode.dispose();
    _nationalityFocusNode.dispose();
    _heightFocusNode.dispose();
    _weightFocusNode.dispose();
    _qualificationFocusNode.dispose();
    _experienceFocusNode.dispose();
    _civilIdFocusNode.dispose();
    _civilIdExpiryFocusNode.dispose();
    _passportFocusNode.dispose();
    _passportExpiryFocusNode.dispose();
    _drivingLicenceFocusNode.dispose();
    _drivingLicenceExpiryFocusNode.dispose();
    super.dispose();
  }

  void setMobileNumber(String mobileNumber) {
    String initMobile = mobileNumber;
    String initIsoCode = 'KWT';

    if (initMobile.isNotEmpty) {
      if (initMobile.contains(' ')) {
        final spaceIndex = initMobile.indexOf(' ');
        final code = initMobile.substring(0, spaceIndex).replaceAll('+', '');
        initMobile = initMobile.substring(spaceIndex + 1);
        final country = CountryPickerHelper.getCountryByPhoneCode(code);
        if (country != null) initIsoCode = country.iso3Code;
      } else {
        String numberStr = initMobile;
        if (numberStr.startsWith('+')) {
          numberStr = numberStr.substring(1);
        }

        bool found = false;
        for (int i = 4; i >= 1; i--) {
          if (numberStr.length > i) {
            final code = numberStr.substring(0, i);
            final country = CountryPickerHelper.getCountryByPhoneCode(code);
            if (country != null) {
              initIsoCode = country.isoCode;
              initMobile = numberStr.substring(i);
              found = true;
              break;
            }
          }
        }

        if (!found && numberStr.startsWith('965')) {
          initIsoCode = 'KW';
          initMobile = numberStr.substring(3);
        } else if (!found && numberStr.startsWith('91') && numberStr.length >= 12) {
          initIsoCode = 'IN';
          initMobile = numberStr.substring(2);
        }
      }
    }

    _mobileController = MobileNumberController(
      text: initMobile,
      isoCode: initIsoCode,
      iso3Code: initIsoCode.length == 3,
    );
    final cubit = context.read<EditProfileCubit>();
    cubit.onMobileChanged(_mobileController.controller.text, _mobileController.country.phoneDetail);

    if (mounted) {
      setState(() {});
    }
  }

  Widget _buildSectionTitle(String title) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: Spacing.medium),
      child: Text(
        title,
        style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold, color: context.colorScheme.primary),
      ),
    );
  }

  Future<void> _openDatePicker(
    TextEditingController controller,
    String hint,
    void Function(String) onChanged,
    FocusNode? nextFocusNode, {
    bool isExpiryDate = false,
    bool isBirthDate = false,
  }) async {
    // Dismiss any open keyboard before showing the calendar dialog
    FocusScope.of(context).unfocus();

    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);

    final firstDate = isExpiryDate ? today : DateTime(1900);
    final lastDate = isExpiryDate
        ? DateTime(today.year + 20, today.month, today.day)
        : isBirthDate
        ? today
        : DateTime(2100);

    DateTime initialDate = today;
    if (controller.text.isNotEmpty) {
      try {
        initialDate = DateTime.parse(controller.text);
      } catch (_) {}
    }

    if (initialDate.isAfter(lastDate)) {
      initialDate = lastDate;
    } else if (initialDate.isBefore(firstDate)) {
      initialDate = firstDate;
    }

    final date = await showDatePicker(
      context: context,
      initialDate: initialDate,
      firstDate: firstDate,
      lastDate: lastDate,
      // Force calendar-only mode — prevents text-input mode from triggering keyboard
      initialEntryMode: DatePickerEntryMode.calendarOnly,
    );
    if (date != null) {
      final formatted = DateFormat('yyyy-MM-dd').format(date);
      controller.text = formatted;
      onChanged(formatted);
      if (mounted) {
        setState(() {});
      }
      if (nextFocusNode != null) {
        nextFocusNode.requestFocus();
      }
    }
  }

  Widget _buildDatePicker(
    TextEditingController controller,
    FocusNode focusNode,
    String hint,
    void Function(String) onChanged,
    FocusNode? nextFocusNode, {
    bool isExpiryDate = false,
    bool isBirthDate = false,
    String? errorText,
  }) {
    return CommonTextField(
      controller: controller,
      focusNode: focusNode,
      inputFieldLabel: hint,
      hintText: hint,
      readOnly: true,
      errorText: errorText,
      // readOnly fields have no keyboard — no textInputAction needed
      suffixIcon: Icon(Icons.calendar_month, color: context.colorScheme.onSurface),
      onTap: () async {
        await _openDatePicker(
          controller,
          hint,
          onChanged,
          nextFocusNode,
          isExpiryDate: isExpiryDate,
          isBirthDate: isBirthDate,
        );
      },
    );
  }

  Future<void> _onNationalityTap(List<String> items, EditProfileCubit cubit, FocusNode? nextFocusNode) async {
    final value = await context.push(
      '${context.currentPath}/common-list',
      extra: CommonListArgs(
        data: items,
        title: context.localizations.selectNationality,
        selectedItem: _nationalityController.text,
      ),
    );
    if (value != null) {
      setState(() => _nationalityController.text = value.toString());
      cubit.onNationalityChanged(value.toString());
      if (nextFocusNode != null) {
        nextFocusNode.requestFocus();
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final cubit = context.read<EditProfileCubit>();
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isCompanyType =
        userType == UserType.company || userType == UserType.companyRole || userType == UserType.siteSupervisor;
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final canUpdate = {UserType.companyRole}.contains(userType)
        ? (rolePermissionList.contains(RolePermissionEnum.companyProfileUpdate.key))
        : true;
    final errors = context.select<EditProfileCubit, Map<String, String>>((value) => value.state.fieldErrors);

    return MultiBlocListener(
      listeners: [
        BlocListener<EditProfileCubit, EditProfileState>(
          listenWhen: (previous, current) =>
              previous.validationTick != current.validationTick && current.fieldErrors.isNotEmpty,
          listener: (context, state) {
            final messages = state.fieldErrors.values.toList();
            final content = messages.length == 1 ? messages.first : messages.map((message) => '• $message').join('\n');
            showErrorMessage(context: context, content: content);
          },
        ),
        // Re-populate all fields whenever the profile is refreshed (via notification or pull-to-refresh)
        BlocListener<UserProfileBloc, UserProfileState>(
          listenWhen: (previous, current) =>
              previous.data != current.data && current.data != null,
          listener: (context, state) {
            if (state.data != null) {
              _populateFromUserData(state.data!);
            }
          },
        ),
        BlocListener<EditProfileCubit, EditProfileState>(
          listenWhen: (previous, current) =>
              previous.countryList != current.countryList || previous.nationality != current.nationality,
          listener: (context, state) {
            if (state.countryList.isNotEmpty) {
              final country = state.countryList.firstWhereOrNull((e) => e.id == state.nationality);
              if (country != null) {
                final nationalityName = country.nationality ?? '';
                _nationalityController.text = nationalityName;
                cubit.onNationalityChanged(nationalityName);
              }
            }
          },
        ),
      ],
      child: IgnorePointer(
        ignoring: !canUpdate,
        child: isCompanyType
            ? Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  CommonTextField(
                    controller: _nameController,
                    focusNode: _fullNameFocusNode,
                    inputFieldLabel: l10n.fullName,
                    hintText: l10n.fullName,
                    errorText: errors['name'],
                    onChanged: cubit.onNameChanged,
                    onEditingComplete: () => _emailFocusNode.requestFocus(),
                  ),
                  const Gap(Spacing.medium),
                  CommonTextField(
                    controller: _emailController,
                    focusNode: _emailFocusNode,
                    inputFieldLabel: l10n.emailAddress,
                    hintText: l10n.enterYourEmailAddress,
                    textInputAction: TextInputAction.next,
                    errorText: errors['email'],
                    onChanged: cubit.onEmailChanged,
                    onEditingComplete: () => _mobileFocusNode.requestFocus(),
                    readOnly: true,
                    suffixIcon: GestureDetector(
                      onTap: () async {
                        final token = await context.read<EditProfileCubit>().sendOtpToOldCredential(credentialType: 2);
                        if (token != null && context.mounted) {
                          final result = await context.push<ChangeCredentialResult>(
                            '${context.currentPath}/change-credential',
                            extra: ChangeCredentialExtra(
                              args: const ChangeCredentialArgs(credentialType: 2),
                              oldCredToken: token,
                            ),
                          );
                          if (result != null && context.mounted) {
                            _emailController.text = result.newValue;
                            context.read<EditProfileCubit>().applyCredentialResult(
                              credentialType: result.credentialType,
                              verifiedToken: result.verifiedToken,
                              newValue: result.newValue,
                            );
                          }
                        }
                      },
                      child: Container(
                        margin: const EdgeInsetsDirectional.only(end: Spacing.medium),
                        padding: const EdgeInsetsDirectional.symmetric(
                          horizontal: Spacing.medium,
                          vertical: Spacing.small,
                        ),
                        decoration: BoxDecoration(
                          color: context.colorScheme.primary.withValues(alpha: 0.8),
                          borderRadius: ShapeBorderRadius.large,
                        ),
                        child: Text(
                          _emailController.text.isEmpty ? l10n.add : l10n.change,
                          textAlign: TextAlign.center,
                          style: context.theme.textTheme.labelSmall?.copyWith(
                            fontWeight: FontWeight.w500,
                            color: context.colorScheme.onPrimary,
                          ),
                        ),
                      ),
                    ),
                  ),
                  const Gap(Spacing.medium),
                  MobileNumberField(
                    controller: _mobileController,
                    mobileFocus: _mobileFocusNode,
                    label: l10n.phoneNumber,
                    hintText: l10n.phoneNumber,
                    keyboardType: TextInputType.number,
                    inputFormatter: [FilteringTextInputFormatter.digitsOnly],
                    isMobileField: true,
                    errorText: errors['mobile'],
                    onChanged: (v) => cubit.onMobileChanged(v, _mobileController.country.phoneDetail),
                    readOnly: true,
                    suffixIcon: SvgImageFromAsset(
                      SvgIcons.icnArrowRight,
                      fit: BoxFit.scaleDown,
                      color: context.colorScheme.onSurface,
                    ),
                    validator: (val) => null,
                    onTap: () async {
                      final token = await context.read<EditProfileCubit>().sendOtpToOldCredential(credentialType: 1);
                      if (token != null && context.mounted) {
                        final result = await context.push<ChangeCredentialResult>(
                          '${context.currentPath}/change-credential',
                          extra: ChangeCredentialExtra(
                            args: const ChangeCredentialArgs(credentialType: 1),
                            oldCredToken: token,
                          ),
                        );
                        if (result != null && context.mounted) {
                          setMobileNumber(result.newValue.trim());
                          context.read<EditProfileCubit>().applyCredentialResult(
                            credentialType: result.credentialType,
                            verifiedToken: result.verifiedToken,
                            newValue: result.newValue,
                          );
                        }
                      }
                    },
                  ),
                  const Gap(Spacing.xxLarge),
                  Visibility(
                    visible: {UserType.companyRole}.contains(userType)
                        ? (rolePermissionList.contains(RolePermissionEnum.companyProfileUpdate.key))
                        : true,
                    child: BlocSelector<EditProfileCubit, EditProfileState, ({bool isProcessing, bool mobileInvalid})>(
                      selector: (state) => (
                        isProcessing: state.status is ProgressStatusProcessing<bool>,
                        mobileInvalid:
                            isInvalidEnteredMobile(state.mobileInput) ||
                            profileNameError(state.name.value) != null ||
                            profileEmailError(state.emailInput.value) != null,
                      ),
                      builder: (context, buttonState) {
                        final isDisabled = buttonState.isProcessing || buttonState.mobileInvalid;
                        return SizedBox(
                          width: double.infinity,
                          child: ElevatedButton(
                            style: ElevatedButtonPrimaryStyle(context),
                            onPressed: isDisabled
                                ? null
                                : () {
                                    final userData = context.read<UserProfileBloc>().state.data;
                                    cubit.updateProfile(originalData: userData, userType: userType);
                                  },
                            child: buttonState.isProcessing
                                ? SizedBox(
                                    height: 20,
                                    width: 20,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2.5,
                                      color: context.colorScheme.onPrimary,
                                    ),
                                  )
                                : Text(l10n.save),
                          ),
                        );
                      },
                    ),
                  ),
                ],
              )
            : Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _buildSectionTitle(l10n.personalDetails),
                  CommonTextField(
                    controller: _nameController,
                    focusNode: _fullNameFocusNode,
                    inputFieldLabel: l10n.fullName,
                    hintText: l10n.fullName,
                    textInputAction: TextInputAction.next,
                    errorText: errors['name'],
                    onChanged: cubit.onNameChanged,
                    onEditingComplete: () => _emailFocusNode.requestFocus(),
                  ),
                  const Gap(Spacing.medium),
                  CommonTextField(
                    controller: _emailController,
                    focusNode: _emailFocusNode,
                    inputFieldLabel: l10n.emailAddress,
                    hintText: l10n.enterYourEmailAddress,
                    textInputAction: TextInputAction.next,
                    errorText: errors['email'],
                    onChanged: cubit.onEmailChanged,
                    onEditingComplete: () => _mobileFocusNode.requestFocus(),
                  ),
                  const Gap(Spacing.medium),
                  BlocSelector<EditProfileCubit, EditProfileState, MobileInput>(
                    selector: (state) => state.mobileInput,
                    builder: (context, mobileInput) {
                      final displayError = mobileInput.displayError;
                      final enteredNumber = mobileInput.value.trim().isNotEmpty;
                      final errorText = !enteredNumber
                          ? null
                          : errors['mobile'] ??
                                (displayError == null || displayError == MobileInputError.required
                                    ? null
                                    : displayError.getErrorMessage(context));
                      return MobileNumberField(
                        controller: _mobileController,
                        mobileFocus: _mobileFocusNode,
                        label: l10n.phoneNumber,
                        hintText: l10n.phoneNumber,
                        isMobileField: true,
                        keyboardType: TextInputType.number,
                        inputFormatter: [FilteringTextInputFormatter.digitsOnly],
                        errorText: errorText,
                        onChanged: (v) {
                          cubit.onMobileChanged(v, _mobileController.country.phoneDetail);
                        },
                        textInputAction: TextInputAction.next,
                        onEditingComplete: () => _dobFocusNode.requestFocus(),
                      );
                    },
                  ),
                  const Gap(Spacing.medium),
                  _buildDatePicker(
                    _dobController,
                    _dobFocusNode,
                    l10n.dateOfBirth,
                    cubit.onDateOfBirthChanged,
                    _genderFocusNode,
                    isBirthDate: true,
                    errorText: errors['dateOfBirth'],
                  ),
                  const Gap(Spacing.medium),
                  CustomDropDown<String>(
                    focus: _genderFocusNode,
                    dropDownPadding: false,
                    value: _selectedGender.isNotEmpty ? _selectedGender : null,
                    labelText: l10n.gender,
                    hintText: l10n.selectGender,
                    items: const ['Male', 'Female', 'Other'],
                    itemModel: (item) {
                      if (item == 'Male') return l10n.male;
                      if (item == 'Female') return l10n.female;
                      if (item == 'Other') return l10n.other;
                      return item ?? '';
                    },
                    onChanged: (newValue) {
                      if (newValue != null) {
                        setState(() => _selectedGender = newValue);
                        cubit.onGenderChanged(newValue);
                      }
                      // After gender selection → move to nationality (same as guard entry)
                      _nationalityFocusNode.requestFocus();
                    },
                  ),
                  const Gap(Spacing.medium),
                  BlocBuilder<EditProfileCubit, EditProfileState>(
                    builder: (context, state) {
                      return CommonTextField(
                        controller: _nationalityController,
                        focusNode: _nationalityFocusNode,
                        readOnly: true,
                        inputFieldLabel: l10n.nationalityLabel,
                        hintText: l10n.selectNationality,
                        onTap: () {
                          final latestState = context.read<EditProfileCubit>().state;
                          final items =
                              latestState.countryList
                                  .map((e) => e.nationality ?? '')
                                  .where((e) => e.isNotEmpty)
                                  .toSet()
                                  .toList()
                                ..sort();
                          _onNationalityTap(items, cubit, _heightFocusNode);
                        },
                      );
                    },
                  ),
                  const Gap(Spacing.medium),
                  Row(
                    spacing: Spacing.medium,
                    children: [
                      Expanded(
                        child: CommonTextField(
                          controller: _heightController,
                          focusNode: _heightFocusNode,
                          inputFieldLabel: l10n.height,
                          hintText: l10n.enterHeight,
                          keyboardType: const TextInputType.numberWithOptions(decimal: true),
                          inputFormatters: [
                            FilteringTextInputFormatter.allow(RegExp(r'[0-9.]')),
                            LengthLimitingTextInputFormatter(6),
                          ],
                          errorText: errors['height'],
                          textInputAction: TextInputAction.next,
                          onChanged: cubit.onHeightChanged,
                          onEditingComplete: () => _weightFocusNode.requestFocus(),
                        ),
                      ),
                      Expanded(
                        child: CommonTextField(
                          controller: _weightController,
                          focusNode: _weightFocusNode,
                          inputFieldLabel: l10n.weight,
                          hintText: l10n.enterWeight,
                          keyboardType: const TextInputType.numberWithOptions(decimal: true),
                          inputFormatters: [
                            FilteringTextInputFormatter.allow(RegExp(r'[0-9.]')),
                            LengthLimitingTextInputFormatter(6),
                          ],
                          errorText: errors['weight'],
                          textInputAction: TextInputAction.next,
                          onChanged: cubit.onWeightChanged,
                          onEditingComplete: () => _qualificationFocusNode.requestFocus(),
                        ),
                      ),
                    ],
                  ),

                  const Gap(Spacing.large),
                  _buildSectionTitle(l10n.professionalDetails),
                  CommonTextField(
                    controller: _qualificationController,
                    focusNode: _qualificationFocusNode,
                    inputFieldLabel: l10n.qualification,
                    hintText: l10n.enterQualification,
                    errorText: errors['qualification'],
                    textInputAction: TextInputAction.next,
                    onChanged: cubit.onQualificationChanged,
                    onEditingComplete: () => _experienceFocusNode.requestFocus(),
                  ),
                  const Gap(Spacing.medium),
                  CommonTextField(
                    controller: _experienceController,
                    focusNode: _experienceFocusNode,
                    inputFieldLabel: l10n.experience,
                    hintText: l10n.enterExperience,
                    keyboardType: TextInputType.number,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(2)],
                    errorText: errors['experience'],
                    textInputAction: TextInputAction.next,
                    onChanged: cubit.onExperienceChanged,
                    onEditingComplete: () => _civilIdFocusNode.requestFocus(),
                  ),

                  const Gap(Spacing.large),
                  _buildSectionTitle(l10n.identificationDocuments),
                  CommonTextField(
                    controller: _civilIdController,
                    focusNode: _civilIdFocusNode,
                    inputFieldLabel: l10n.civilId,
                    hintText: l10n.enterCivilId,
                    keyboardType: TextInputType.number,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(12)],
                    errorText: errors['civilId'],
                    textInputAction: TextInputAction.next,
                    onChanged: cubit.onCivilIdChanged,
                    onEditingComplete: () => _civilIdExpiryFocusNode.requestFocus(),
                  ),
                  const Gap(Spacing.small),
                  _buildDatePicker(
                    _civilIdExpiryController,
                    _civilIdExpiryFocusNode,
                    l10n.civilIdExpiryDateLabel,
                    cubit.onCivilIdExpiryDateChanged,
                    _passportFocusNode,
                    isExpiryDate: true,
                    errorText: errors['civilIdExpiryDate'],
                  ),
                  const Gap(Spacing.medium),

                  CommonTextField(
                    controller: _passportController,
                    focusNode: _passportFocusNode,
                    inputFieldLabel: l10n.passportNumber,
                    hintText: l10n.enterPassportNumber,
                    inputFormatters: [
                      FilteringTextInputFormatter.allow(RegExp(r'[A-Za-z0-9]')),
                      LengthLimitingTextInputFormatter(20),
                    ],
                    errorText: errors['passportNumber'],
                    textInputAction: TextInputAction.next,
                    onChanged: cubit.onPassportNumberChanged,
                    onEditingComplete: () => _passportExpiryFocusNode.requestFocus(),
                  ),
                  const Gap(Spacing.small),
                  _buildDatePicker(
                    _passportExpiryController,
                    _passportExpiryFocusNode,
                    l10n.passportExpiryDate,
                    cubit.onPassportExpiryDateChanged,
                    _drivingLicenceFocusNode,
                    isExpiryDate: true,
                    errorText: errors['passportExpiryDate'],
                  ),
                  const Gap(Spacing.medium),

                  CommonTextField(
                    controller: _drivingLicenceController,
                    focusNode: _drivingLicenceFocusNode,
                    inputFieldLabel: l10n.drivingLicenceNumber,
                    hintText: l10n.enterDrivingLicenceNumber,
                    inputFormatters: [
                      FilteringTextInputFormatter.allow(RegExp(r'[A-Za-z0-9-]')),
                      LengthLimitingTextInputFormatter(30),
                    ],
                    errorText: errors['drivingLicence'],
                    textInputAction: TextInputAction.next,
                    onChanged: cubit.onDrivingLicenceChanged,
                    onEditingComplete: () => _drivingLicenceExpiryFocusNode.requestFocus(),
                  ),
                  const Gap(Spacing.small),
                  _buildDatePicker(
                    _drivingLicenceExpiryController,
                    _drivingLicenceExpiryFocusNode,
                    l10n.drivingLicenceExpiryDate,
                    cubit.onDrivingLicenceExpiryDateChanged,
                    null,
                    isExpiryDate: true,
                    errorText: errors['drivingLicenceExpiryDate'],
                  ),
                  const Gap(Spacing.xxLarge),
                  Visibility(
                    visible: {UserType.companyRole}.contains(userType)
                        ? (rolePermissionList.contains(RolePermissionEnum.companyProfileUpdate.key))
                        : true,
                    child: BlocSelector<EditProfileCubit, EditProfileState, ({bool isProcessing, bool formInvalid})>(
                      selector: (state) => (
                        isProcessing: state.status is ProgressStatusProcessing<bool>,
                        formInvalid:
                            civilIdBlocksSave(state.civilId, state.civilIdExpiryDate) ||
                            isInvalidEnteredMobile(state.mobileInput) ||
                            passportBlocksSave(state.passportNumber, state.passportExpiryDate) ||
                            drivingLicenceBlocksSave(state.drivingLicence, state.drivingLicenceExpiryDate) ||
                            profileNameError(state.name.value) != null ||
                            profileEmailError(state.emailInput.value) != null,
                      ),
                      builder: (context, buttonState) {
                        final isDisabled = buttonState.isProcessing || buttonState.formInvalid;
                        return SizedBox(
                          width: double.infinity,
                          child: ElevatedButton(
                            style: ElevatedButtonPrimaryStyle(context),
                            onPressed: isDisabled
                                ? null
                                : () {
                                    final userData = context.read<UserProfileBloc>().state.data;
                                    cubit.updateProfile(originalData: userData, userType: userType);
                                  },
                            child: buttonState.isProcessing
                                ? SizedBox(
                                    height: 20,
                                    width: 20,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2.5,
                                      color: context.colorScheme.onPrimary,
                                    ),
                                  )
                                : Text(l10n.save),
                          ),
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

/// Bundles the [ChangeCredentialArgs] and the OTP token returned by
/// `send-otp-old-cred` for passing via GoRouter's `extra`.
class ChangeCredentialExtra {
  const ChangeCredentialExtra({required this.args, required this.oldCredToken});

  final ChangeCredentialArgs args;
  final String oldCredToken;
}
