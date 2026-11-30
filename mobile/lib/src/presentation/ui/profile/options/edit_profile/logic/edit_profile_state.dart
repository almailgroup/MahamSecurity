import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

class EditProfileState extends Equatable with FormzMixin {
  final List<CountryModel> countryList;
  final String selectedImage;
  final EmailAddressInput emailInput;
  final MobileInput mobileInput;
  final bool isLoading;
  final UserNameInput name;
  final String gender;
  final String dateOfBirth;
  final String height;
  final String weight;
  final String nationality;
  final String experience;
  final String qualification;
  final String civilId;
  final String civilIdExpiryDate;
  final String passportNumber;
  final String passportExpiryDate;
  final String drivingLicence;
  final String drivingLicenceExpiryDate;
  final ProgressStatus<bool> status;
  /// True only when the last successful save changed the profile photo.
  final bool updatedProfileImage;
  /// Field key to a user-facing validation message. Empty when the form is valid.
  final Map<String, String> fieldErrors;
  /// Increments each time local validation fails so the form can show the messages.
  final int validationTick;
  /// Token from verify-otp (verifyType=3) for email change. Null until user
  /// completes the change-email flow.
  final String? pendingEmailToken;
  /// Token from verify-otp (verifyType=3) for mobile change. Null until user
  /// completes the change-mobile flow.
  final String? pendingMobileToken;
  /// Display value for the new email (shown in the field after flow completes).
  final String? pendingEmail;
  /// Display value for the new mobile (shown in the field after flow completes).
  final String? pendingMobile;

  @override
  List<Object?> get props => [
    selectedImage,
    isLoading,
    emailInput,
    mobileInput,
    name,
    gender,
    dateOfBirth,
    height,
    weight,
    nationality,
    experience,
    qualification,
    civilId,
    civilIdExpiryDate,
    passportNumber,
    passportExpiryDate,
    drivingLicence,
    drivingLicenceExpiryDate,
    status,
    updatedProfileImage,
    fieldErrors,
    validationTick,
    countryList,
    pendingEmailToken,
    pendingMobileToken,
    pendingEmail,
    pendingMobile,
  ];

  const EditProfileState({
    this.countryList = const [],
    this.selectedImage = '',
    this.isLoading = false,
    this.emailInput = const EmailAddressInput.pure(),
    this.mobileInput = const MobileInput.pure(),
    this.name = const UserNameInput.pure(),
    this.gender = '',
    this.dateOfBirth = '',
    this.height = '',
    this.weight = '',
    this.nationality = '',
    this.experience = '',
    this.qualification = '',
    this.civilId = '',
    this.civilIdExpiryDate = '',
    this.passportNumber = '',
    this.passportExpiryDate = '',
    this.drivingLicence = '',
    this.drivingLicenceExpiryDate = '',
    this.status = const ProgressStatus.initial(),
    this.updatedProfileImage = false,
    this.fieldErrors = const {},
    this.validationTick = 0,
    this.pendingEmailToken,
    this.pendingMobileToken,
    this.pendingEmail,
    this.pendingMobile,
  });

  @override
  List<FormzInput<Object, Object?>> get inputs => [emailInput, mobileInput, name];

  EditProfileState copyWith({
    String? selectedImage,
    EmailAddressInput? emailInput,
    MobileInput? mobileInput,
    bool? isLoading,
    UserNameInput? name,
    String? gender,
    String? dateOfBirth,
    String? height,
    String? weight,
    String? nationality,
    String? experience,
    String? qualification,
    String? civilId,
    String? civilIdExpiryDate,
    String? passportNumber,
    String? passportExpiryDate,
    String? drivingLicence,
    String? drivingLicenceExpiryDate,
    ProgressStatus<bool>? status,
    bool? updatedProfileImage,
    Map<String, String>? fieldErrors,
    int? validationTick,
    List<CountryModel>? countryList,
    String? pendingEmailToken,
    String? pendingMobileToken,
    String? pendingEmail,
    String? pendingMobile,
  }) {
    return EditProfileState(
      countryList: countryList ?? this.countryList,
      selectedImage: selectedImage ?? this.selectedImage,
      emailInput: emailInput ?? this.emailInput,
      mobileInput: mobileInput ?? this.mobileInput,
      isLoading: isLoading ?? this.isLoading,
      name: name ?? this.name,
      gender: gender ?? this.gender,
      dateOfBirth: dateOfBirth ?? this.dateOfBirth,
      height: height ?? this.height,
      weight: weight ?? this.weight,
      nationality: nationality ?? this.nationality,
      experience: experience ?? this.experience,
      qualification: qualification ?? this.qualification,
      civilId: civilId ?? this.civilId,
      civilIdExpiryDate: civilIdExpiryDate ?? this.civilIdExpiryDate,
      passportNumber: passportNumber ?? this.passportNumber,
      passportExpiryDate: passportExpiryDate ?? this.passportExpiryDate,
      drivingLicence: drivingLicence ?? this.drivingLicence,
      drivingLicenceExpiryDate: drivingLicenceExpiryDate ?? this.drivingLicenceExpiryDate,
      status: status ?? this.status,
      updatedProfileImage: updatedProfileImage ?? this.updatedProfileImage,
      fieldErrors: fieldErrors ?? this.fieldErrors,
      validationTick: validationTick ?? this.validationTick,
      pendingEmailToken: pendingEmailToken ?? this.pendingEmailToken,
      pendingMobileToken: pendingMobileToken ?? this.pendingMobileToken,
      pendingEmail: pendingEmail ?? this.pendingEmail,
      pendingMobile: pendingMobile ?? this.pendingMobile,
    );
  }

  Map<String, String> withoutError(String key) {
    if (!fieldErrors.containsKey(key)) return fieldErrors;
    return Map<String, String>.from(fieldErrors)..remove(key);
  }
}
