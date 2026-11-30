import 'package:common_extensions/common_extensions.dart';
import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:geocoding/geocoding.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/city_list_model.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/data/model/state_list_model.dart';
import 'package:security_saas/src/data/services/network/response/guard_model.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

/// Civil ID must be exactly 12 digits, with no spaces or special characters.
final civilIdPattern = RegExp(r'^\d{12}$');

class GuardEntryState extends Equatable with FormzMixin {
  final GuardResponseData? args;
  final UserNameInput fullName;
  final EmailAddressInput emailAddress;
  final MobileInput mobile;
  final PasswordInput password;
  final ExtraInput gender;
  final ExtraInput dateOfBirth;
  final ExtraInput height;
  final ExtraInput weight;
  final ExtraInput joinDate;
  final ExtraInput employeeId;
  final ExtraInput notes;
  final ExtraInput guardCountry;
  final ExtraInput guardState;
  final ExtraInput guardCity;
  final AddressInput address;
  final ExtraInput passportNumber;
  final ExpiryDateInput passportExpiryDate;
  final ExtraInput drivingLicenceNumber;
  final ExpiryDateInput drivingLicenceExpiryDate;
  final ExtraInput qualification;
  final ExtraInput experience;
  final ExtraInput siteId;
  final ExtraInput nationality;
  final ExtraInput civilId;
  final ExpiryDateInput civilIdExpiryDate;
  final ExtraInput selfieReminderInterval;
  final ExtraInput presentAddressCountry;
  final ExtraInput presentAddressState;
  final ExtraInput presentAddressCity;
  final AddressInput presentAddressDetails;
  final String? presentAddressCountryId;
  final String? presentAddressStateId;
  final String? presentAddressCityId;
  final bool sameAsPermanentAddress;
  final dynamic profileImage;
  final String? localProfilePath;
  final String? selectedCountryId;
  final String? selectedStateId;
  final ExtraInput guardType;
  final String? guardTypeId;
  final List<UploadFileResponse> guardDocument;
  final List<DocumentResponseModel> guardDocuments;
  final List<dynamic> selectImageList;
  final List<dynamic> removeSelectImageList;
  final Placemark? placeMark;
  final List<CountryModel> countryList;
  final List<StateModel> stateList;
  final List<CityModel> cityList;
  final List<StateModel> presentStateList;
  final List<CityModel> presentCityList;
  final List<SiteData> siteList;
  final List<GuardType> guardTypeList;
  final List<LeavePolicyData> leavePolicyList;
  final ExtraInput leavePolicyId;
  final List<int> weekOffDays;
  final bool assetReturnEnabled;
  final ProgressStatus<GuardData> status;
  final ProgressStatus<GuardResponseData> guardDataStatus;
  final ProgressStatus<bool> loadingStatus;

  const GuardEntryState({
    this.args,
    this.fullName = const UserNameInput.pure(),
    this.emailAddress = const EmailAddressInput.pure(),
    this.mobile = const MobileInput.pure(),
    this.password = const PasswordInput.pure(),
    this.gender = const ExtraInput.pure(),
    this.dateOfBirth = const ExtraInput.pure(),
    this.height = const ExtraInput.pure('', 1, 10000, false, false),
    this.weight = const ExtraInput.pure('', 1, 10000, false, false),
    this.joinDate = const ExtraInput.pure(),
    this.employeeId = const ExtraInput.pure('', 1, 10000, false, false),
    this.passportNumber = const ExtraInput.pure('', 5, 20, false, false, true, false),
    this.passportExpiryDate = const ExpiryDateInput.pure(isRequired: false),
    this.drivingLicenceNumber = const ExtraInput.pure('', 5, 20, false, false, false, true),
    this.drivingLicenceExpiryDate = const ExpiryDateInput.pure(isRequired: false),
    this.qualification = const ExtraInput.pure('', 1, 10000, false, false),
    this.experience = const ExtraInput.pure('', 1, 10000, false, false),
    this.address = const AddressInput.pure(),
    this.guardCountry = const ExtraInput.pure(),
    this.guardState = const ExtraInput.pure(),
    this.guardCity = const ExtraInput.pure(),
    this.siteId = const ExtraInput.pure('', 1, 10000, false, true),
    this.nationality = const ExtraInput.pure('', 2, 10000, false, true),
    this.civilId = const ExtraInput.pure('', 12, 12, false, false),
    this.civilIdExpiryDate = const ExpiryDateInput.pure(isRequired: false),
    this.selfieReminderInterval = const ExtraInput.pure('', 1, 10000, false, false),
    this.presentAddressCountry = const ExtraInput.pure('', 1, 10000, false, false),
    this.presentAddressState = const ExtraInput.pure('', 1, 10000, false, false),
    this.presentAddressCity = const ExtraInput.pure('', 1, 10000, false, false),
    this.presentAddressDetails = const AddressInput.pure(),
    this.presentAddressCountryId,
    this.presentAddressStateId,
    this.presentAddressCityId,
    this.sameAsPermanentAddress = false,
    this.profileImage,
    this.localProfilePath,
    this.guardType = const ExtraInput.pure(),
    this.guardTypeId,
    this.notes = const ExtraInput.pure('', 1, 10000, false, false),
    this.status = const ProgressStatus.initial(),
    this.guardDataStatus = const ProgressStatus.initial(),
    this.loadingStatus = const ProgressStatus.initial(),
    this.placeMark,
    this.countryList = const [],
    this.stateList = const [],
    this.cityList = const [],
    this.presentStateList = const [],
    this.presentCityList = const [],
    this.siteList = const [],
    this.guardDocument = const [],
    this.guardDocuments = const [],
    this.selectImageList = const [],
    this.removeSelectImageList = const [],
    this.guardTypeList = const [],
    this.leavePolicyList = const [],
    this.leavePolicyId = const ExtraInput.pure('', 1, 10000, false, true),
    this.weekOffDays = const [],
    this.assetReturnEnabled = false,
    this.selectedCountryId,
    this.selectedStateId,
  });

  @override
  List<Object?> get props => [
    args,
    fullName,
    mobile,
    emailAddress,
    status,
    guardDataStatus,
    loadingStatus,
    password,
    gender,
    dateOfBirth,
    height,
    weight,
    joinDate,
    employeeId,
    notes,
    placeMark,
    stateList,
    countryList,
    cityList,
    presentStateList,
    presentCityList,
    siteList,
    selectImageList,
    removeSelectImageList,
    guardTypeList,
    guardDocument,
    guardDocuments,
    guardType,
    guardCountry,
    guardState,
    guardCity,
    passportNumber,
    passportExpiryDate,
    drivingLicenceNumber,
    drivingLicenceExpiryDate,
    qualification,
    experience,
    address,
    siteId,
    nationality,
    civilId,
    civilIdExpiryDate,
    selfieReminderInterval,
    presentAddressCountry,
    presentAddressState,
    presentAddressCity,
    presentAddressDetails,
    presentAddressCountryId,
    presentAddressStateId,
    presentAddressCityId,
    sameAsPermanentAddress,
    profileImage,
    localProfilePath,
    selectedCountryId,
    selectedStateId,
    weekOffDays,
    leavePolicyId,
    leavePolicyList,
    assetReturnEnabled,
  ];

  bool get hasActiveSite => siteList.any((e) => e.isActive == ActiveStatus.active.value);

  bool get hasInactiveAssignedSite {
    if (siteId.value.isEmpty) return false;
    final assignedSite = siteList.firstWhereOrNull((e) => e.id == siteId.value);
    return assignedSite == null || assignedSite.isActive != ActiveStatus.active.value;
  }

  bool get hasMissingPrerequisites {
    final isAdd = args?.moduleType == FormActionType.add.value;
    final isEdit = args?.moduleType == FormActionType.edit.value;
    if (isAdd) {
      return guardTypeList.isEmpty || leavePolicyList.isEmpty || !hasActiveSite;
    }
    if (isEdit) {
      return !hasActiveSite || hasInactiveAssignedSite;
    }
    return false;
  }

  /// True if at least one of mobile/email is filled
  bool get hasMobileOrEmail => mobile.value.isNotEmpty || emailAddress.value.isNotEmpty;

  /// Cross-validation: mobile or email is valid
  bool get mobileOrEmailValid {
    if (mobile.value.isNotEmpty && emailAddress.value.isEmpty) {
      return mobile.isValid;
    }
    if (emailAddress.value.isNotEmpty && mobile.value.isEmpty) {
      return emailAddress.isValid;
    }
    if (mobile.value.isNotEmpty && emailAddress.value.isNotEmpty) {
      return mobile.isValid && emailAddress.isValid;
    }
    return false; // both empty
  }

  /// Cross-validation: at least one of civil ID / passport must be filled and valid.
  bool get civilIdOrPassportValid {
    final civilVal = civilId.value.trim();
    final passportVal = passportNumber.value.trim();
    if (civilVal.isEmpty && passportVal.isEmpty) {
      return false;
    }
    final civilFilledAndValid = civilIdPattern.hasMatch(civilId.value);
    final passportFilledAndValid = passportVal.isNotEmpty && passportNumber.isValid;
    return civilFilledAndValid || passportFilledAndValid;
  }

  bool get passportExpiryDateValid {
    if (passportNumber.value.trim().isEmpty) return true;
    return passportExpiryDate.value.trim().isNotEmpty && passportExpiryDate.isValid;
  }

  bool get civilIdExpiryDateValid {
    if (civilId.value.trim().isEmpty) return true;
    return civilIdExpiryDate.value.trim().isNotEmpty && civilIdExpiryDate.isValid;
  }

  /// Civil ID is optional, but any value entered must be exactly 12 digits.
  bool get civilIdLengthValid {
    final civilVal = civilId.value;
    if (civilVal.isEmpty) return true;
    return civilIdPattern.hasMatch(civilVal);
  }

  @override
  bool get isValid {
    final baseInputsValid = inputs
        .where(
          (i) =>
              i != mobile &&
              i != emailAddress &&
              i != civilId &&
              i != civilIdExpiryDate &&
              i != passportNumber &&
              i != passportExpiryDate,
        )
        .every((i) => i.isValid);
    return baseInputsValid &&
        mobileOrEmailValid &&
        civilIdOrPassportValid &&
        civilIdLengthValid &&
        passportExpiryDateValid &&
        civilIdExpiryDateValid;
  }

  @override
  bool get isNotValid => !isValid;

  @override
  List<FormzInput<Object, Object?>> get inputs => [
    fullName,
    mobile,
    emailAddress,
    password,
    gender,
    guardType,
    dateOfBirth,
    joinDate,
    guardCountry,
    guardState,
    guardCity,
    address,
    civilId,
    civilIdExpiryDate,
    passportNumber,
    passportExpiryDate,
    siteId,
    nationality,
    employeeId,
    selfieReminderInterval,
    leavePolicyId,
  ];

  GuardEntryState copyWith({
    GuardResponseData? args,
    UserNameInput? fullName,
    EmailAddressInput? emailAddress,
    MobileInput? mobile,
    PasswordInput? password,
    ExtraInput? gender,
    ExtraInput? dateOfBirth,
    ExtraInput? height,
    ExtraInput? weight,
    ExtraInput? joinDate,
    ExtraInput? employeeId,
    ExtraInput? notes,
    ExtraInput? guardCountry,
    ExtraInput? guardState,
    ExtraInput? guardCity,
    ExtraInput? passportNumber,
    ExpiryDateInput? passportExpiryDate,
    ExtraInput? drivingLicenceNumber,
    ExpiryDateInput? drivingLicenceExpiryDate,
    ExtraInput? qualification,
    ExtraInput? experience,
    AddressInput? address,
    ExtraInput? siteId,
    ExtraInput? nationality,
    ExtraInput? civilId,
    ExpiryDateInput? civilIdExpiryDate,
    ExtraInput? selfieReminderInterval,
    ExtraInput? presentAddressCountry,
    ExtraInput? presentAddressState,
    ExtraInput? presentAddressCity,
    AddressInput? presentAddressDetails,
    String? presentAddressCountryId,
    String? presentAddressStateId,
    String? presentAddressCityId,
    bool? sameAsPermanentAddress,
    dynamic profileImage,
    String? localProfilePath,
    bool clearLocalProfile = false,
    String? selectedCountryId,
    String? selectedStateId,
    ExtraInput? guardType,
    String? guardTypeId,
    List<UploadFileResponse>? guardDocument,
    List<DocumentResponseModel>? guardDocuments,
    Placemark? placeMark,
    List<CountryModel>? countryList,
    List<StateModel>? stateList,
    List<CityModel>? cityList,
    List<StateModel>? presentStateList,
    List<CityModel>? presentCityList,
    List<SiteData>? siteList,
    List<dynamic>? selectImageList,
    List<GuardType>? guardTypeList,
    List<dynamic>? removeSelectImageList,
    ProgressStatus<GuardData>? status,
    ProgressStatus<GuardResponseData>? guardDataStatus,
    ProgressStatus<bool>? loadingStatus,
    List<int>? weekOffDays,
    ExtraInput? leavePolicyId,
    List<LeavePolicyData>? leavePolicyList,
    bool? assetReturnEnabled,
  }) {
    return GuardEntryState(
      args: args ?? this.args,
      fullName: fullName ?? this.fullName,
      emailAddress: emailAddress ?? this.emailAddress,
      mobile: mobile ?? this.mobile,
      password: password ?? this.password,
      gender: gender ?? this.gender,
      dateOfBirth: dateOfBirth ?? this.dateOfBirth,
      height: height ?? this.height,
      weight: weight ?? this.weight,
      joinDate: joinDate ?? this.joinDate,
      employeeId: employeeId ?? this.employeeId,
      notes: notes ?? this.notes,
      guardCountry: guardCountry ?? this.guardCountry,
      guardState: guardState ?? this.guardState,
      guardCity: guardCity ?? this.guardCity,
      passportNumber: passportNumber ?? this.passportNumber,
      passportExpiryDate: passportExpiryDate ?? this.passportExpiryDate,
      drivingLicenceNumber: drivingLicenceNumber ?? this.drivingLicenceNumber,
      drivingLicenceExpiryDate: drivingLicenceExpiryDate ?? this.drivingLicenceExpiryDate,
      qualification: qualification ?? this.qualification,
      experience: experience ?? this.experience,
      address: address ?? this.address,
      siteId: siteId ?? this.siteId,
      nationality: nationality ?? this.nationality,
      civilId: civilId ?? this.civilId,
      civilIdExpiryDate: civilIdExpiryDate ?? this.civilIdExpiryDate,
      selfieReminderInterval: selfieReminderInterval ?? this.selfieReminderInterval,
      presentAddressCountry: presentAddressCountry ?? this.presentAddressCountry,
      presentAddressState: presentAddressState ?? this.presentAddressState,
      presentAddressCity: presentAddressCity ?? this.presentAddressCity,
      presentAddressDetails: presentAddressDetails ?? this.presentAddressDetails,
      presentAddressCountryId: presentAddressCountryId ?? this.presentAddressCountryId,
      presentAddressStateId: presentAddressStateId ?? this.presentAddressStateId,
      presentAddressCityId: presentAddressCityId ?? this.presentAddressCityId,
      sameAsPermanentAddress: sameAsPermanentAddress ?? this.sameAsPermanentAddress,
      profileImage: profileImage ?? this.profileImage,
      localProfilePath: clearLocalProfile ? null : localProfilePath ?? this.localProfilePath,
      selectedCountryId: selectedCountryId ?? this.selectedCountryId,
      selectedStateId: selectedStateId ?? this.selectedStateId,
      guardType: guardType ?? this.guardType,
      guardTypeId: guardTypeId ?? this.guardTypeId,
      guardDocument: guardDocument ?? this.guardDocument,
      guardDocuments: guardDocuments ?? this.guardDocuments,
      placeMark: placeMark ?? this.placeMark,
      countryList: countryList ?? this.countryList,
      stateList: stateList ?? this.stateList,
      cityList: cityList ?? this.cityList,
      presentStateList: presentStateList ?? this.presentStateList,
      presentCityList: presentCityList ?? this.presentCityList,
      siteList: siteList ?? this.siteList,
      selectImageList: selectImageList ?? this.selectImageList,
      guardTypeList: guardTypeList ?? this.guardTypeList,
      removeSelectImageList: removeSelectImageList ?? this.removeSelectImageList,
      status: status ?? this.status,
      guardDataStatus: guardDataStatus ?? this.guardDataStatus,
      loadingStatus: loadingStatus ?? this.loadingStatus,
      weekOffDays: weekOffDays ?? this.weekOffDays,
      leavePolicyId: leavePolicyId ?? this.leavePolicyId,
      leavePolicyList: leavePolicyList ?? this.leavePolicyList,
      assetReturnEnabled: assetReturnEnabled ?? this.assetReturnEnabled,
    );
  }
}
