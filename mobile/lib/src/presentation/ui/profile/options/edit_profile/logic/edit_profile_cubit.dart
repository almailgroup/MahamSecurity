import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:image_cropper/image_cropper.dart';
import 'package:image_picker/image_picker.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/user_model.dart';
import 'package:security_saas/src/data/repository/auth_repository.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/data/repository/user_repository.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

import 'edit_profile_state.dart';

base class EditProfileCubit extends BaseCubit<EditProfileState> {
  EditProfileCubit(
    super.initialState, {
    required UserRepository userRepository,
    required AmazonRepository amazonRepository,
    required CommonRepository commonRepository,
    required LoadingHandler loadingHandler,
    required AuthRepository authRepository,
  }) : _userRepository = userRepository,
       _amazonRepository = amazonRepository,
       _commonRepository = commonRepository,
       _loadingHandler = loadingHandler,
       _authRepository = authRepository;

  final UserRepository _userRepository;
  final CommonRepository _commonRepository;
  final LoadingHandler _loadingHandler;
  final AmazonRepository _amazonRepository;
  final AuthRepository _authRepository;

  Future<void> getCountryList() async {
    try {
      final result = await processRequest(
        _commonRepository.getCountryList,
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(countryList: result));
      }
    } catch (e) {
      // Ignored
    }
  }

  Future<void> onPickImageRequested(
    ImageSource source,
    String profileImage, {
    UserData? originalData,
    UserType? userType,
    Future<bool> Function(String path)? detectFaceInImage,
  }) async {
    try {
      emit(state.copyWith(isLoading: true));

      final pickedFile = await ImagePicker().pickImage(source: source);

      if (pickedFile != null) {
        await _processProfileImage(
          pickedFile.path,
          originalData: originalData,
          userType: userType,
          detectFaceInImage: detectFaceInImage,
        );
      } else {
        emit(state.copyWith(isLoading: false));
      }
    } catch (e) {
      emit(state.copyWith(isLoading: false));
    }
  }

  Future<void> onProfileImageCaptured(
    String imagePath, {
    UserData? originalData,
    UserType? userType,
    Future<bool> Function(String path)? detectFaceInImage,
  }) async {
    try {
      emit(state.copyWith(isLoading: true));
      await _processProfileImage(
        imagePath,
        originalData: originalData,
        userType: userType,
        detectFaceInImage: detectFaceInImage,
      );
    } catch (e) {
      emit(state.copyWith(isLoading: false));
    }
  }

  Future<void> _processProfileImage(
    String sourcePath, {
    UserData? originalData,
    UserType? userType,
    Future<bool> Function(String path)? detectFaceInImage,
  }) async {
    final croppedFile = await ImageCropper().cropImage(
      sourcePath: sourcePath,
      compressFormat: ImageCompressFormat.jpg,
      uiSettings: [
        AndroidUiSettings(
          toolbarTitle: AppLocalizations.current.cropImageTitle,
          initAspectRatio: CropAspectRatioPreset.original,
          lockAspectRatio: false,
        ),
        IOSUiSettings(title: AppLocalizations.current.cropImageTitle),
      ],
    );

    if (croppedFile != null) {
      if (detectFaceInImage != null && await detectFaceInImage(croppedFile.path)) {
        emit(state.copyWith(isLoading: false));
        return;
      }
      emit(state.copyWith(selectedImage: croppedFile.path));
      await uploadProfilePicture(croppedFile.path, originalData: originalData, userType: userType);
    }
    emit(state.copyWith(isLoading: false));
  }

  void onNameChanged(String value) {
    final errors = Map<String, String>.from(state.withoutError('name'));
    final nameError = profileNameError(value);
    if (nameError != null) errors['name'] = nameError;
    emit(state.copyWith(name: UserNameInput.dirty(value), fieldErrors: errors));
  }

  void onGenderChanged(String value) {
    emit(state.copyWith(gender: value));
  }

  void onDateOfBirthChanged(String value) {
    emit(state.copyWith(dateOfBirth: value, fieldErrors: state.withoutError('dateOfBirth')));
  }

  void onHeightChanged(String value) => emit(state.copyWith(height: value, fieldErrors: state.withoutError('height')));

  void onWeightChanged(String value) => emit(state.copyWith(weight: value, fieldErrors: state.withoutError('weight')));

  void onNationalityChanged(String value) => emit(state.copyWith(nationality: value));

  void onExperienceChanged(String value) =>
      emit(state.copyWith(experience: value, fieldErrors: state.withoutError('experience')));

  void onQualificationChanged(String value) =>
      emit(state.copyWith(qualification: value, fieldErrors: state.withoutError('qualification')));

  void onCivilIdChanged(String value) {
    emit(
      state.copyWith(
        civilId: value,
        fieldErrors: _civilIdFieldErrors(civilId: value, expiry: state.civilIdExpiryDate, current: state.fieldErrors),
      ),
    );
  }

  void onCivilIdExpiryDateChanged(String value) {
    emit(
      state.copyWith(
        civilIdExpiryDate: value,
        fieldErrors: _civilIdFieldErrors(civilId: state.civilId, expiry: value, current: state.fieldErrors),
      ),
    );
  }

  void onPassportNumberChanged(String value) {
    emit(
      state.copyWith(
        passportNumber: value,
        fieldErrors: _passportFieldErrors(number: value, expiry: state.passportExpiryDate, current: state.fieldErrors),
      ),
    );
  }

  void onPassportExpiryDateChanged(String value) {
    emit(
      state.copyWith(
        passportExpiryDate: value,
        fieldErrors: _passportFieldErrors(number: state.passportNumber, expiry: value, current: state.fieldErrors),
      ),
    );
  }

  void onDrivingLicenceChanged(String value) {
    emit(
      state.copyWith(
        drivingLicence: value,
        fieldErrors: _drivingLicenceFieldErrors(
          licence: value,
          expiry: state.drivingLicenceExpiryDate,
          current: state.fieldErrors,
        ),
      ),
    );
  }

  void onDrivingLicenceExpiryDateChanged(String value) {
    emit(
      state.copyWith(
        drivingLicenceExpiryDate: value,
        fieldErrors: _drivingLicenceFieldErrors(
          licence: state.drivingLicence,
          expiry: value,
          current: state.fieldErrors,
        ),
      ),
    );
  }

  void onEmailChanged(String value) {
    final errors = Map<String, String>.from(state.withoutError('email'));
    final emailError = profileEmailError(value);
    if (emailError != null) errors['email'] = emailError;
    emit(state.copyWith(emailInput: EmailAddressInput.dirty(value), fieldErrors: errors));
  }

  void onMobileChanged(String value, PhoneDetail phoneDetail) {
    final input = value.trim().isEmpty ? MobileInput.pure(value, phoneDetail) : MobileInput.dirty(value, phoneDetail);
    emit(state.copyWith(mobileInput: input, fieldErrors: state.withoutError('mobile')));
  }

  Future<void> updateProfile({String? path, UserData? originalData, UserType? userType}) async {
    final includeIdentity =
        userType != UserType.company && userType != UserType.companyRole && userType != UserType.siteSupervisor;
    final errors = validateEditProfileFields(state, includeIdentity: includeIdentity);
    if (errors.isNotEmpty) {
      final mobileValue = state.mobileInput.value.trim();
      emit(
        state.copyWith(
          name: UserNameInput.dirty(state.name.value),
          emailInput: EmailAddressInput.dirty(state.emailInput.value),
          mobileInput: mobileValue.isEmpty
              ? MobileInput.pure(state.mobileInput.value, state.mobileInput.phoneDetail)
              : MobileInput.dirty(state.mobileInput.value, state.mobileInput.phoneDetail),
          fieldErrors: errors,
          validationTick: state.validationTick + 1,
          status: const ProgressStatus.initial(),
        ),
      );
      return;
    }

    emit(state.copyWith(status: const ProgressStatus.processing(), fieldErrors: const {}));
    try {
      if (userType == UserType.guard || originalData?.userType == 5) {
        // Only send changed fields to profile-update-requests API
        final Map<String, dynamic> body = {};

        if (path != null && path.isNotEmpty) body['profileImage'] = path;

        if (state.name.value.isNotEmpty && state.name.value != originalData?.name) {
          body['name'] = state.name.value;
        }
        if (state.emailInput.value.isNotEmpty && state.emailInput.value != originalData?.email) {
          body['email'] = state.emailInput.value;
        }
        if (state.mobileInput.value.isNotEmpty &&
            '+${state.mobileInput.phoneDetail?.code} ${state.mobileInput.value}' != originalData?.mobile) {
          body['mobile'] = '+${state.mobileInput.phoneDetail?.code} ${state.mobileInput.value}'.trim();
        }
        if (state.gender.isNotEmpty &&
            state.gender.toLowerCase() !=
                (originalData?.gender?.toLowerCase() ?? originalData?.guardDetails?.gender?.toLowerCase())) {
          body['gender'] = state.gender.toLowerCase();
        }
        if (state.dateOfBirth.isNotEmpty &&
            state.dateOfBirth != originalData?.guardDetails?.dateOfBirth?.split('T').first) {
          body['dateOfBirth'] = state.dateOfBirth;
        }
        if (state.height.isNotEmpty && state.height != (originalData?.height ?? originalData?.guardDetails?.height)) {
          body['height'] = state.height;
        }
        if (state.weight.isNotEmpty && state.weight != (originalData?.weight ?? originalData?.guardDetails?.weight)) {
          body['weight'] = state.weight;
        }
        final String? selectedNationalityId = state.countryList
            .firstWhereOrNull((element) => element.nationality?.toLowerCase() == state.nationality.toLowerCase())
            ?.id;
        if (state.nationality.isNotEmpty && selectedNationalityId != originalData?.guardDetails?.nationality) {
          body['nationalityId'] = selectedNationalityId;
        }
        if (state.experience.isNotEmpty && state.experience != originalData?.guardDetails?.experience?.toString()) {
          body['experience'] = int.tryParse(state.experience);
        }
        if (state.qualification.isNotEmpty && state.qualification != originalData?.guardDetails?.qualification) {
          body['qualification'] = state.qualification;
        }
        final civilIdChanged = state.civilId.isNotEmpty && state.civilId != originalData?.guardDetails?.civilId;
        final civilExpiryChanged =
            state.civilIdExpiryDate.isNotEmpty &&
            state.civilIdExpiryDate != originalData?.guardDetails?.civilIdExpiryDate?.split('T').first;
        if (civilIdChanged) {
          body['civilId'] = state.civilId;
        }
        if (civilExpiryChanged || (civilIdChanged && state.civilIdExpiryDate.isNotEmpty)) {
          body['civilIdExpiryDate'] = state.civilIdExpiryDate;
        }
        final passportChanged =
            state.passportNumber.isNotEmpty && state.passportNumber != originalData?.guardDetails?.passportNumber;
        final passportExpiryChanged =
            state.passportExpiryDate.isNotEmpty &&
            state.passportExpiryDate != originalData?.guardDetails?.passportExpiryDate?.split('T').first;
        if (passportChanged) {
          body['passportNumber'] = state.passportNumber;
        }
        if (passportExpiryChanged || (passportChanged && state.passportExpiryDate.isNotEmpty)) {
          body['passportExpiryDate'] = state.passportExpiryDate;
        }
        final licenceChanged =
            state.drivingLicence.isNotEmpty && state.drivingLicence != originalData?.guardDetails?.drivingLicence;
        final licenceExpiryChanged =
            state.drivingLicenceExpiryDate.isNotEmpty &&
            state.drivingLicenceExpiryDate !=
                originalData?.guardDetails?.drivingLicenceExpiryDate?.split('T').first;
        if (licenceChanged) {
          body['drivingLicence'] = state.drivingLicence;
        }
        if (licenceExpiryChanged || (licenceChanged && state.drivingLicenceExpiryDate.isNotEmpty)) {
          body['drivingLicenceExpiryDate'] = state.drivingLicenceExpiryDate;
        }

        if (body.isEmpty) {
          emit(state.copyWith(status: const ProgressStatus.success(true), updatedProfileImage: false));
          return;
        }

        bool? result = await processRequest(
          () => _userRepository.createProfileUpdateRequest(body),
          loadingHandler: _loadingHandler.handleLoading,
          throwOnError: true,
        );
        if (result ?? false) {
          emit(state.copyWith(status: const ProgressStatus.success(false), fieldErrors: const {}));
        }
      } else {
        final isNotCompany =
            userType != UserType.company &&
            userType != UserType.companyRole &&
            originalData?.userType != UserType.company.value &&
            originalData?.userType != UserType.companyRole.value;
        bool? result = await processRequest(
          () => _userRepository.updateProfile(
            profileImage: path,
            name: state.name.value.isNotEmpty ? state.name.value : null,
            // Email / mobile are now changed via the credential-change flow;
            // pass the verified tokens so the server can apply the change.
            email: (state.pendingEmailToken?.isNotEmpty ?? false) ? state.emailInput.value : null,
            mobile: (state.pendingMobileToken?.isNotEmpty ?? false)
                ? '+${state.mobileInput.phoneDetail?.code} ${state.mobileInput.value}'.trim()
                : null,
            emailToken: state.pendingEmailToken.isNullOrEmpty ? null : state.pendingEmailToken,
            mobileToken: state.pendingMobileToken.isNullOrEmpty ? null : state.pendingMobileToken,
            gender: isNotCompany && state.gender.isNotEmpty ? state.gender.toLowerCase() : null,
            dateOfBirth: isNotCompany && state.dateOfBirth.isNotEmpty ? state.dateOfBirth : null,
            height: isNotCompany && state.height.isNotEmpty ? state.height : null,
            weight: isNotCompany && state.weight.isNotEmpty ? state.weight : null,
            nationalityId: isNotCompany && state.nationality.isNotEmpty
                ? state.countryList
                    .firstWhereOrNull((element) => element.nationality?.toLowerCase() == state.nationality.toLowerCase())
                    ?.id
                : null,
            experience: isNotCompany && state.experience.isNotEmpty ? int.tryParse(state.experience) : null,
            qualification: isNotCompany && state.qualification.isNotEmpty ? state.qualification : null,
            civilId: isNotCompany && state.civilId.isNotEmpty ? state.civilId : null,
            civilIdExpiryDate: isNotCompany && state.civilIdExpiryDate.isNotEmpty ? state.civilIdExpiryDate : null,
            passportNumber: isNotCompany && state.passportNumber.isNotEmpty ? state.passportNumber : null,
            passportExpiryDate: isNotCompany && state.passportExpiryDate.isNotEmpty ? state.passportExpiryDate : null,
            drivingLicence: isNotCompany && state.drivingLicence.isNotEmpty ? state.drivingLicence : null,
            drivingLicenceExpiryDate: isNotCompany && state.drivingLicenceExpiryDate.isNotEmpty ? state.drivingLicenceExpiryDate : null,
          ),
          loadingHandler: _loadingHandler.handleLoading,
          throwOnError: true,
        );
        if (result ?? false) {
          emit(
            state.copyWith(
              status: const ProgressStatus.success(true),
              updatedProfileImage: path != null && path.isNotEmpty,
              pendingEmailToken: '',
              pendingMobileToken: '',
              fieldErrors: const {},
            ),
          );
        }
      }
    } catch (error, stackTrace) {
      final apiErrors = fieldErrorsFromApi(error);
      if (!path.isNullOrEmpty) {
        emit(
          state.copyWith(
            status: ProgressStatus.failed(error),
            selectedImage: originalData?.profileImage ?? originalData?.guardDetails?.profileImage ?? '',
            fieldErrors: apiErrors.isEmpty ? state.fieldErrors : apiErrors,
          ),
        );
      } else {
        emit(
          state.copyWith(
            status: ProgressStatus.failed(error),
            fieldErrors: apiErrors.isEmpty ? state.fieldErrors : apiErrors,
          ),
        );
      }
      handleError(error, stackTrace);
    }
  }

  Future<void> uploadProfilePicture(String path, {UserData? originalData, UserType? userType}) async {
    try {
      final result = await processRequest(
        () => _amazonRepository.uploadUserImagesToS3(folderType: 'profile', images: [XFile(path)]),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        await updateProfile(path: result.first.filename ?? '', originalData: originalData, userType: userType);
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> onRemovePreviousProfilePicture(String filePath) async {
    try {
      await processRequest(() => _userRepository.removeFile([filePath]), loadingHandler: _loadingHandler.handleLoading);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  /// Step 0: Send OTP to the currently registered email or mobile.
  /// On success, returns the token so the caller can navigate to the
  /// change-credential screen.
  ///
  /// [credentialType]: 1 = Mobile, 2 = Email
  Future<String?> sendOtpToOldCredential({required int credentialType}) async {
    try {
      final token = await processRequest(
        () => _authRepository.sendOtpToOldCredential(type: credentialType),
        loadingHandler: _loadingHandler.handleLoading,
      );
      return token;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return null;
    }
  }

  /// Called by EditProfileView after the change-credential flow returns.
  /// Stores the verified token and updates the displayed email / mobile.
  void applyCredentialResult({required int credentialType, required String verifiedToken, required String newValue}) {
    if (credentialType == 2) {
      // Email
      emit(
        state.copyWith(
          pendingEmailToken: verifiedToken,
          pendingEmail: newValue,
          emailInput: EmailAddressInput.dirty(newValue),
        ),
      );
    } else {
      // Mobile  (newValue is full "+cc number" string)
      emit(state.copyWith(pendingMobileToken: verifiedToken, pendingMobile: newValue));
    }
  }
}

final _civilIdPattern = RegExp(r'^\d{12}$');

/// True when a Civil ID was started but is not exactly 12 digits.
bool isIncompleteCivilId(String value) {
  final civilId = value.trim();
  return civilId.isNotEmpty && !_civilIdPattern.hasMatch(civilId);
}

/// Expiry is required once a Civil ID is entered, and it cannot be in the past.
String? civilIdExpiryError(String civilId, String expiry) {
  if (civilId.trim().isEmpty) return null;
  final value = expiry.trim();
  if (value.isEmpty) return AppLocalizations.current.civilIdExpiryRequired;
  final date = _parseProfileDate(value);
  if (date == null || _isBeforeToday(date)) return AppLocalizations.current.pastDatesNotAllowed;
  return null;
}

bool civilIdBlocksSave(String civilId, String expiry) {
  return isIncompleteCivilId(civilId) || civilIdExpiryError(civilId, expiry) != null;
}

/// True when a number was typed and it fails the country length check.
bool isInvalidEnteredMobile(MobileInput input) {
  final value = input.value.trim();
  return value.isNotEmpty && input.isNotValid && input.error != MobileInputError.required;
}

final _passportCharset = RegExp(r'^[A-Za-z0-9]+$');

/// Matches the profile-update passport rule: optional, otherwise 5–20 letters or digits.
String? passportNumberError(String raw) {
  final value = raw.trim();
  if (value.isEmpty) return null;
  final l10n = AppLocalizations.current;
  if (value.length < 5) return l10n.passportNumberMin;
  if (value.length > 20) return l10n.passportNumberMax;
  if (!_passportCharset.hasMatch(value)) return l10n.passportNumberFormat;
  return null;
}

/// Required once a passport number is entered, and it cannot be in the past.
String? passportExpiryDateError(String number, String raw) {
  final value = raw.trim();
  if (number.trim().isNotEmpty && value.isEmpty) return AppLocalizations.current.passportExpiryRequired;
  if (value.isEmpty) return null;
  final date = _parseProfileDate(value);
  if (date == null || _isBeforeToday(date)) return AppLocalizations.current.pastDatesNotAllowed;
  return null;
}

bool passportBlocksSave(String number, String expiry) {
  return passportNumberError(number) != null || passportExpiryDateError(number, expiry) != null;
}

/// Optional. When entered, it must be 5–30 letters, numbers, or hyphens.
bool isInvalidDrivingLicence(String raw) {
  final value = raw.trim();
  return value.isNotEmpty && !_drivingLicencePattern.hasMatch(value);
}

/// Required once a driving licence number is entered, and it cannot be in the past.
String? drivingLicenceExpiryError(String licence, String raw) {
  final value = raw.trim();
  if (licence.trim().isNotEmpty && value.isEmpty) return AppLocalizations.current.drivingLicenceExpiryRequired;
  if (value.isEmpty) return null;
  final date = _parseProfileDate(value);
  if (date == null || _isBeforeToday(date)) return AppLocalizations.current.pastDatesNotAllowed;
  return null;
}

bool drivingLicenceBlocksSave(String licence, String expiry) {
  return isInvalidDrivingLicence(licence) || drivingLicenceExpiryError(licence, expiry) != null;
}

Map<String, String> _drivingLicenceFieldErrors({
  required String licence,
  required String expiry,
  required Map<String, String> current,
}) {
  final errors = Map<String, String>.from(current)..remove('drivingLicence')..remove('drivingLicenceExpiryDate');
  if (isInvalidDrivingLicence(licence)) {
    errors['drivingLicence'] = AppLocalizations.current.drivingLicenceFormat;
  }
  final expiryError = drivingLicenceExpiryError(licence, expiry);
  if (expiryError != null) errors['drivingLicenceExpiryDate'] = expiryError;
  return errors;
}

Map<String, String> _passportFieldErrors({
  required String number,
  required String expiry,
  required Map<String, String> current,
}) {
  final errors = Map<String, String>.from(current)..remove('passportNumber')..remove('passportExpiryDate');
  final numberError = passportNumberError(number);
  if (numberError != null) errors['passportNumber'] = numberError;
  final expiryError = passportExpiryDateError(number, expiry);
  if (expiryError != null) errors['passportExpiryDate'] = expiryError;
  return errors;
}

Map<String, String> _civilIdFieldErrors({
  required String civilId,
  required String expiry,
  required Map<String, String> current,
}) {
  final errors = Map<String, String>.from(current)..remove('civilId')..remove('civilIdExpiryDate');
  if (isIncompleteCivilId(civilId)) {
    errors['civilId'] = AppLocalizations.current.civilIdFormat;
  }
  final expiryError = civilIdExpiryError(civilId, expiry);
  if (expiryError != null) errors['civilIdExpiryDate'] = expiryError;
  return errors;
}
final _nameLettersPattern = RegExp(r'^(?=.*\p{L})[\p{L}\p{M}\s]+$', unicode: true);
final _drivingLicencePattern = RegExp(r'^[A-Za-z0-9-]{5,30}$');

/// Optional. When entered, 2–50 letters from any alphabet, including characters such as ğ, plus spaces.
String? profileNameError(String raw) {
  final value = raw.trim();
  if (value.isEmpty) return null;
  final l10n = AppLocalizations.current;
  if (value.length < 2) return l10n.nameMin;
  if (value.length > 50) return l10n.nameMax;
  if (!_nameLettersPattern.hasMatch(value)) return l10n.nameLettersOnly;
  return null;
}

final _emailPattern = RegExp(
  r"^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$",
);

/// Optional. When entered, it must be a valid email of at most 100 characters.
String? profileEmailError(String raw) {
  final value = raw.trim();
  if (value.isEmpty) return null;
  final l10n = AppLocalizations.current;
  if (value.length > 100) return l10n.maximumMaxlengthCharactersOnlyAllowed(100);
  if (!_emailPattern.hasMatch(value)) return l10n.emailInvalid;
  return null;
}
final _measurePattern = RegExp(r'^\d{1,3}(\.\d{1,2})?$');
final _experiencePattern = RegExp(r'^\d+$');

/// Client-side checks that match profile update rules, so invalid values are
/// shown on the field instead of being sent to the API.
Map<String, String> validateEditProfileFields(EditProfileState state, {required bool includeIdentity}) {
  final l10n = AppLocalizations.current;
  final errors = <String, String>{};

  final nameError = profileNameError(state.name.value);
  if (nameError != null) errors['name'] = nameError;

  final emailError = profileEmailError(state.emailInput.value);
  if (emailError != null) errors['email'] = emailError;

  if (state.mobileInput.value.trim().isNotEmpty && state.mobileInput.isNotValid) {
    errors['mobile'] = l10n.errorMobileInvalidFormat;
  }

  final dob = _parseProfileDate(state.dateOfBirth);
  if (state.dateOfBirth.trim().isNotEmpty && (dob == null || _isAfterToday(dob))) {
    errors['dateOfBirth'] = l10n.dateOfBirthPast;
  }

  _validateMeasure(state.height, 300, l10n.heightFormat, 'height', errors);
  _validateMeasure(state.weight, 500, l10n.weightFormat, 'weight', errors);

  final qualification = state.qualification.trim();
  if (qualification.isNotEmpty && (qualification.length < 2 || qualification.length > 100)) {
    errors['qualification'] = l10n.qualificationLength;
  }

  final experience = state.experience.trim();
  if (experience.isNotEmpty) {
    final years = int.tryParse(experience);
    if (!_experiencePattern.hasMatch(experience) || years == null || years < 0 || years > 60) {
      errors['experience'] = l10n.experienceRange;
    }
  }

  if (!includeIdentity) return errors;

  final civilId = state.civilId.trim();
  if (civilId.isNotEmpty && !_civilIdPattern.hasMatch(civilId)) {
    errors['civilId'] = l10n.civilIdFormat;
  }
  if (civilId.isNotEmpty && state.civilIdExpiryDate.trim().isEmpty) {
    errors['civilIdExpiryDate'] = l10n.civilIdExpiryRequired;
  }
  _validateExpiry(state.civilIdExpiryDate, 'civilIdExpiryDate', l10n.pastDatesNotAllowed, errors);

  final passportError = passportNumberError(state.passportNumber);
  if (passportError != null) errors['passportNumber'] = passportError;
  final passportExpiryError = passportExpiryDateError(state.passportNumber, state.passportExpiryDate);
  if (passportExpiryError != null) errors['passportExpiryDate'] = passportExpiryError;

  if (isInvalidDrivingLicence(state.drivingLicence)) {
    errors['drivingLicence'] = l10n.drivingLicenceFormat;
  }
  final licenceExpiryError = drivingLicenceExpiryError(state.drivingLicence, state.drivingLicenceExpiryDate);
  if (licenceExpiryError != null) errors['drivingLicenceExpiryDate'] = licenceExpiryError;

  return errors;
}

Map<String, String> fieldErrorsFromApi(Object error) {
  if (error is! InvalidResponseException) return const {};
  final raw = error.errors;
  if (raw == null || raw.isEmpty) return const {};

  final result = <String, String>{};
  raw.forEach((key, value) {
    final text = _apiErrorText(value);
    if (text.isNotEmpty) result[key] = text;
  });
  return result;
}

String _apiErrorText(Object? value) {
  if (value == null) return '';
  if (value is List) {
    return value.map((item) => item.toString().trim()).where((item) => item.isNotEmpty).join('\n');
  }
  return value.toString().trim();
}

void _validateMeasure(String raw, double max, String message, String key, Map<String, String> errors) {
  final value = raw.trim();
  if (value.isEmpty) return;
  final parsed = double.tryParse(value);
  if (!_measurePattern.hasMatch(value) || parsed == null || parsed > max) {
    errors[key] = message;
  }
}

void _validateExpiry(String raw, String key, String message, Map<String, String> errors) {
  final value = raw.trim();
  if (value.isEmpty || errors.containsKey(key)) return;
  final date = _parseProfileDate(value);
  if (date == null || _isBeforeToday(date)) {
    errors[key] = message;
  }
}

DateTime? _parseProfileDate(String raw) {
  final value = raw.trim();
  if (value.isEmpty) return null;
  return DateTime.tryParse(value);
}

bool _isBeforeToday(DateTime date) {
  final today = DateTime.now();
  final start = DateTime(today.year, today.month, today.day);
  return DateTime(date.year, date.month, date.day).isBefore(start);
}

bool _isAfterToday(DateTime date) {
  final today = DateTime.now();
  final start = DateTime(today.year, today.month, today.day);
  return DateTime(date.year, date.month, date.day).isAfter(start);
}
