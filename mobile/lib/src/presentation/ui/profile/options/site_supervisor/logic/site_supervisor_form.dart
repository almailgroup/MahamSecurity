import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/utils/constants.dart';
import 'package:security_saas/src/utils/enum.dart';

enum SiteSupervisorField {
  name,
  email,
  mobile,
  password,
  supervisorNumber,
  gender,
  dateOfBirth,
  height,
  weight,
  joinDate,
  address,
  countryId,
  nationality,
  civilId,
  civilIdExpiryDate,
  passportNumber,
  passportExpiryDate,
  drivingLicence,
  qualification,
  experience,
  notes,
  siteIds,
  leavePolicyId,
  weekOffDays,
}

enum SiteSupervisorErrorCode {
  required,
  nameLength,
  nameLetters,
  emailInvalid,
  emailOrMobile,
  mobileLength,
  passwordLength,
  passwordComplexity,
  supervisorNumberFormat,
  dateOfBirthPast,
  joinDateInvalid,
  addressLength,
  civilIdFormat,
  civilOrPassport,
  civilExpiryRequired,
  passportFormat,
  passportExpiryRequired,
  drivingLicenceFormat,
  qualificationLength,
  experienceRange,
  notesLength,
  heightFormat,
  weightFormat,
  weekOffMax,
}

class SiteSupervisorFormInput extends Equatable {
  const SiteSupervisorFormInput({
    this.name = '',
    this.email = '',
    this.mobile = '',
    this.password = '',
    this.supervisorNumber = '',
    this.gender = '',
    this.dateOfBirth = '',
    this.height = '',
    this.weight = '',
    this.joinDate = '',
    this.address = '',
    this.country = '',
    this.stateName = '',
    this.city = '',
    this.countryId = '',
    this.stateId = '',
    this.cityId = '',
    this.notes = '',
    this.nationality = '',
    this.civilId = '',
    this.civilIdExpiryDate = '',
    this.passportNumber = '',
    this.passportExpiryDate = '',
    this.drivingLicence = '',
    this.drivingLicenceExpiryDate = '',
    this.presentAddress = '',
    this.presentCountry = '',
    this.presentState = '',
    this.presentCity = '',
    this.presentCountryId = '',
    this.presentStateId = '',
    this.presentCityId = '',
    this.isPresentSameAsPermanent = false,
    this.qualification = '',
    this.experience = '',
    this.siteIds = const [],
    this.leavePolicyId = '',
    this.weekOffDays = const [],
    this.isEdit = false,
    this.mobileMinLength = 0,
    this.mobileMaxLength = 0,
  });

  factory SiteSupervisorFormInput.fromDetails(SiteSupervisorDetails details, {String timezone = ''}) {
    return SiteSupervisorFormInput(
      name: details.name ?? '',
      email: details.email ?? '',
      mobile: details.mobile ?? '',
      supervisorNumber: details.supervisorNumber ?? '',
      gender: details.gender ?? '',
      dateOfBirth: formatSiteSupervisorGuardDate(details.dateOfBirth),
      height: details.height ?? '',
      weight: details.weight ?? '',
      joinDate: formatSiteSupervisorCompanyDate(details.joinDate, timezone),
      address: details.address ?? '',
      country: details.permanentCountry ?? '',
      stateName: details.permanentState ?? '',
      city: details.permanentCity ?? '',
      countryId: details.countryId ?? '',
      stateId: details.stateId ?? '',
      cityId: details.cityId ?? '',
      notes: details.notes ?? '',
      nationality: details.nationality ?? '',
      civilId: details.civilId ?? '',
      civilIdExpiryDate: details.civilIdExpiryDate ?? '',
      passportNumber: details.passportNumber ?? '',
      passportExpiryDate: details.passportExpiryDate ?? '',
      drivingLicence: details.drivingLicence ?? '',
      drivingLicenceExpiryDate: details.drivingLicenceExpiryDate ?? '',
      presentAddress: details.presentAddress ?? '',
      presentCountry: details.presentCountry ?? '',
      presentState: details.presentState ?? '',
      presentCity: details.presentCity ?? '',
      presentCountryId: details.presentAddressCountryId ?? '',
      presentStateId: details.presentAddressStateId ?? '',
      presentCityId: details.presentAddressCityId ?? '',
      isPresentSameAsPermanent: details.isPresentSameAsPermanent,
      qualification: details.qualification ?? '',
      experience: details.experience ?? '',
      siteIds: details.siteIds,
      leavePolicyId: details.leavePolicyId ?? '',
      weekOffDays: details.weekOffDays,
      isEdit: true,
    );
  }

  final String name;
  final String email;
  final String mobile;
  final String password;
  final String supervisorNumber;
  final String gender;
  final String dateOfBirth;
  final String height;
  final String weight;
  final String joinDate;
  final String address;
  final String country;
  final String stateName;
  final String city;
  final String countryId;
  final String stateId;
  final String cityId;
  final String notes;
  final String nationality;
  final String civilId;
  final String civilIdExpiryDate;
  final String passportNumber;
  final String passportExpiryDate;
  final String drivingLicence;
  final String drivingLicenceExpiryDate;
  final String presentAddress;
  final String presentCountry;
  final String presentState;
  final String presentCity;
  final String presentCountryId;
  final String presentStateId;
  final String presentCityId;
  final bool isPresentSameAsPermanent;
  final String qualification;
  final String experience;
  final List<String> siteIds;
  final String leavePolicyId;
  final List<int> weekOffDays;
  final bool isEdit;
  final int mobileMinLength;
  final int mobileMaxLength;

  SiteSupervisorFormInput copyWith({
    String? name,
    String? email,
    String? mobile,
    String? password,
    String? supervisorNumber,
    String? gender,
    String? dateOfBirth,
    String? height,
    String? weight,
    String? joinDate,
    String? address,
    String? country,
    String? stateName,
    String? city,
    String? countryId,
    String? stateId,
    String? cityId,
    String? notes,
    String? nationality,
    String? civilId,
    String? civilIdExpiryDate,
    String? passportNumber,
    String? passportExpiryDate,
    String? drivingLicence,
    String? drivingLicenceExpiryDate,
    String? presentAddress,
    String? presentCountry,
    String? presentState,
    String? presentCity,
    String? presentCountryId,
    String? presentStateId,
    String? presentCityId,
    bool? isPresentSameAsPermanent,
    String? qualification,
    String? experience,
    List<String>? siteIds,
    String? leavePolicyId,
    List<int>? weekOffDays,
    bool? isEdit,
    int? mobileMinLength,
    int? mobileMaxLength,
    bool clearState = false,
    bool clearCity = false,
    bool clearPresentState = false,
    bool clearPresentCity = false,
  }) {
    return SiteSupervisorFormInput(
      name: name ?? this.name,
      email: email ?? this.email,
      mobile: mobile ?? this.mobile,
      password: password ?? this.password,
      supervisorNumber: supervisorNumber ?? this.supervisorNumber,
      gender: gender ?? this.gender,
      dateOfBirth: dateOfBirth ?? this.dateOfBirth,
      height: height ?? this.height,
      weight: weight ?? this.weight,
      joinDate: joinDate ?? this.joinDate,
      address: address ?? this.address,
      country: country ?? this.country,
      stateName: clearState ? '' : stateName ?? this.stateName,
      city: clearCity || clearState ? '' : city ?? this.city,
      countryId: countryId ?? this.countryId,
      stateId: clearState ? '' : stateId ?? this.stateId,
      cityId: clearCity || clearState ? '' : cityId ?? this.cityId,
      notes: notes ?? this.notes,
      nationality: nationality ?? this.nationality,
      civilId: civilId ?? this.civilId,
      civilIdExpiryDate: civilIdExpiryDate ?? this.civilIdExpiryDate,
      passportNumber: passportNumber ?? this.passportNumber,
      passportExpiryDate: passportExpiryDate ?? this.passportExpiryDate,
      drivingLicence: drivingLicence ?? this.drivingLicence,
      drivingLicenceExpiryDate: drivingLicenceExpiryDate ?? this.drivingLicenceExpiryDate,
      presentAddress: presentAddress ?? this.presentAddress,
      presentCountry: presentCountry ?? this.presentCountry,
      presentState: clearPresentState ? '' : presentState ?? this.presentState,
      presentCity: clearPresentCity || clearPresentState ? '' : presentCity ?? this.presentCity,
      presentCountryId: presentCountryId ?? this.presentCountryId,
      presentStateId: clearPresentState ? '' : presentStateId ?? this.presentStateId,
      presentCityId: clearPresentCity || clearPresentState ? '' : presentCityId ?? this.presentCityId,
      isPresentSameAsPermanent: isPresentSameAsPermanent ?? this.isPresentSameAsPermanent,
      qualification: qualification ?? this.qualification,
      experience: experience ?? this.experience,
      siteIds: siteIds ?? this.siteIds,
      leavePolicyId: leavePolicyId ?? this.leavePolicyId,
      weekOffDays: weekOffDays ?? this.weekOffDays,
      isEdit: isEdit ?? this.isEdit,
      mobileMinLength: mobileMinLength ?? this.mobileMinLength,
      mobileMaxLength: mobileMaxLength ?? this.mobileMaxLength,
    );
  }

  @override
  List<Object?> get props => [
    name,
    email,
    mobile,
    password,
    supervisorNumber,
    gender,
    dateOfBirth,
    height,
    weight,
    joinDate,
    address,
    country,
    stateName,
    city,
    countryId,
    stateId,
    cityId,
    notes,
    nationality,
    civilId,
    civilIdExpiryDate,
    passportNumber,
    passportExpiryDate,
    drivingLicence,
    drivingLicenceExpiryDate,
    presentAddress,
    presentCountry,
    presentState,
    presentCity,
    presentCountryId,
    presentStateId,
    presentCityId,
    isPresentSameAsPermanent,
    qualification,
    experience,
    siteIds,
    leavePolicyId,
    weekOffDays,
    isEdit,
    mobileMinLength,
    mobileMaxLength,
  ];
}

class SiteSupervisorValidation {
  const SiteSupervisorValidation(this.errors);

  final Map<SiteSupervisorField, SiteSupervisorErrorCode> errors;

  bool get isValid => errors.isEmpty;

  SiteSupervisorErrorCode? operator [](SiteSupervisorField field) => errors[field];
}

final _emailPattern = RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$');
final _passwordPattern = RegExp(r'^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,20}$');
final _measurePattern = RegExp(r'^\d{1,3}(\.\d{1,2})?$');
final _ymdPattern = RegExp(r'^\d{4}-\d{2}-\d{2}$');

SiteSupervisorValidation validateSiteSupervisorForm(SiteSupervisorFormInput input, {DateTime? today}) {
  final errors = <SiteSupervisorField, SiteSupervisorErrorCode>{};
  final now = today ?? DateTime.now();
  final todayDate = DateTime(now.year, now.month, now.day);

  final name = input.name.trim();
  if (name.isEmpty) {
    errors[SiteSupervisorField.name] = SiteSupervisorErrorCode.required;
  } else if (name.length < 2 || name.length > 50) {
    errors[SiteSupervisorField.name] = SiteSupervisorErrorCode.nameLength;
  } else if (!AppConstants.namePatternRegExp.hasMatch(name)) {
    errors[SiteSupervisorField.name] = SiteSupervisorErrorCode.nameLetters;
  }

  final email = input.email.trim();
  final mobile = input.mobile.trim();
  final mobileDigits = mobile.replaceAll(RegExp(r'^\+\d+\s*'), '').replaceAll(RegExp(r'\D'), '');
  if (email.isEmpty && mobileDigits.isEmpty) {
    errors[SiteSupervisorField.email] = SiteSupervisorErrorCode.emailOrMobile;
  } else {
    if (email.isNotEmpty && (email.length > 100 || !_emailPattern.hasMatch(email))) {
      errors[SiteSupervisorField.email] = SiteSupervisorErrorCode.emailInvalid;
    }
    if (mobileDigits.isNotEmpty && !_isMobileLengthValid(mobileDigits, input.mobileMinLength, input.mobileMaxLength)) {
      errors[SiteSupervisorField.mobile] = SiteSupervisorErrorCode.mobileLength;
    }
  }

  if (!input.isEdit) {
    final password = input.password;
    if (password.isEmpty) {
      errors[SiteSupervisorField.password] = SiteSupervisorErrorCode.required;
    } else if (password.length < 8 || password.length > 20) {
      errors[SiteSupervisorField.password] = SiteSupervisorErrorCode.passwordLength;
    } else if (!_passwordPattern.hasMatch(password)) {
      errors[SiteSupervisorField.password] = SiteSupervisorErrorCode.passwordComplexity;
    }
  }

  final supervisorNumber = input.supervisorNumber.trim();
  if (supervisorNumber.isNotEmpty && !RegExp(r'^[A-Za-z0-9-]{1,30}$').hasMatch(supervisorNumber)) {
    errors[SiteSupervisorField.supervisorNumber] = SiteSupervisorErrorCode.supervisorNumberFormat;
  }

  if (input.gender.trim().isEmpty) {
    errors[SiteSupervisorField.gender] = SiteSupervisorErrorCode.required;
  }

  final dob = _parseYmd(input.dateOfBirth);
  if (input.dateOfBirth.trim().isEmpty || dob == null) {
    errors[SiteSupervisorField.dateOfBirth] = SiteSupervisorErrorCode.required;
  } else if (!dob.isBefore(todayDate)) {
    errors[SiteSupervisorField.dateOfBirth] = SiteSupervisorErrorCode.dateOfBirthPast;
  }

  _validateMeasure(input.height, SiteSupervisorField.height, 300, errors);
  _validateMeasure(input.weight, SiteSupervisorField.weight, 500, errors);

  if (input.joinDate.trim().isEmpty || _parseYmd(input.joinDate) == null) {
    errors[SiteSupervisorField.joinDate] = input.joinDate.trim().isEmpty
        ? SiteSupervisorErrorCode.required
        : SiteSupervisorErrorCode.joinDateInvalid;
  }

  final address = input.address.trim();
  if (address.isEmpty) {
    errors[SiteSupervisorField.address] = SiteSupervisorErrorCode.required;
  } else if (address.length < 2 || address.length > 255) {
    errors[SiteSupervisorField.address] = SiteSupervisorErrorCode.addressLength;
  }

  if (input.countryId.trim().isEmpty) {
    errors[SiteSupervisorField.countryId] = SiteSupervisorErrorCode.required;
  }
  if (input.nationality.trim().isEmpty) {
    errors[SiteSupervisorField.nationality] = SiteSupervisorErrorCode.required;
  }

  final civilId = input.civilId.trim();
  final passport = input.passportNumber.trim();
  if (civilId.isEmpty && passport.isEmpty) {
    errors[SiteSupervisorField.civilId] = SiteSupervisorErrorCode.civilOrPassport;
    errors[SiteSupervisorField.passportNumber] = SiteSupervisorErrorCode.civilOrPassport;
  }
  if (civilId.isNotEmpty && !RegExp(r'^\d{12}$').hasMatch(civilId)) {
    errors[SiteSupervisorField.civilId] = SiteSupervisorErrorCode.civilIdFormat;
  }
  if (civilId.isNotEmpty && input.civilIdExpiryDate.trim().isEmpty) {
    errors[SiteSupervisorField.civilIdExpiryDate] = SiteSupervisorErrorCode.civilExpiryRequired;
  }
  if (passport.isNotEmpty && !RegExp(r'^[A-Za-z0-9]{5,20}$').hasMatch(passport)) {
    errors[SiteSupervisorField.passportNumber] = SiteSupervisorErrorCode.passportFormat;
  }
  if (passport.isNotEmpty && input.passportExpiryDate.trim().isEmpty) {
    errors[SiteSupervisorField.passportExpiryDate] = SiteSupervisorErrorCode.passportExpiryRequired;
  }

  final licence = input.drivingLicence.trim();
  if (licence.isNotEmpty && !RegExp(r'^[A-Za-z0-9-]{5,30}$').hasMatch(licence)) {
    errors[SiteSupervisorField.drivingLicence] = SiteSupervisorErrorCode.drivingLicenceFormat;
  }

  final qualification = input.qualification.trim();
  if (qualification.isNotEmpty && (qualification.length < 2 || qualification.length > 100)) {
    errors[SiteSupervisorField.qualification] = SiteSupervisorErrorCode.qualificationLength;
  }

  final experience = input.experience.trim();
  if (experience.isNotEmpty) {
    final years = int.tryParse(experience);
    if (years == null || years < 0 || years > 60) {
      errors[SiteSupervisorField.experience] = SiteSupervisorErrorCode.experienceRange;
    }
  }

  final notes = input.notes.trim();
  if (notes.isNotEmpty && (notes.length < 2 || notes.length > 255)) {
    errors[SiteSupervisorField.notes] = SiteSupervisorErrorCode.notesLength;
  }

  if (input.siteIds.isEmpty) {
    errors[SiteSupervisorField.siteIds] = SiteSupervisorErrorCode.required;
  }
  if (input.leavePolicyId.trim().isEmpty) {
    errors[SiteSupervisorField.leavePolicyId] = SiteSupervisorErrorCode.required;
  }
  if (input.weekOffDays.length > 5 || input.weekOffDays.toSet().length != input.weekOffDays.length) {
    errors[SiteSupervisorField.weekOffDays] = SiteSupervisorErrorCode.weekOffMax;
  }

  return SiteSupervisorValidation(errors);
}

bool _isMobileLengthValid(String digits, int minLength, int maxLength) {
  if (minLength <= 0 || maxLength < minLength) return true;
  var phone = digits;
  if (phone.startsWith('0')) phone = phone.substring(1);
  return phone.length >= minLength && phone.length <= maxLength;
}

void _validateMeasure(
  String raw,
  SiteSupervisorField field,
  double max,
  Map<SiteSupervisorField, SiteSupervisorErrorCode> errors,
) {
  final value = raw.trim();
  if (value.isEmpty) return;
  final parsed = double.tryParse(value);
  if (!_measurePattern.hasMatch(value) || parsed == null || parsed > max) {
    errors[field] = field == SiteSupervisorField.height
        ? SiteSupervisorErrorCode.heightFormat
        : SiteSupervisorErrorCode.weightFormat;
  }
}

DateTime? _parseYmd(String raw) {
  final value = raw.trim();
  if (!_ymdPattern.hasMatch(value)) return null;
  final parts = value.split('-');
  final year = int.parse(parts[0]);
  final month = int.parse(parts[1]);
  final day = int.parse(parts[2]);
  final date = DateTime(year, month, day);
  if (date.year != year || date.month != month || date.day != day) return null;
  return date;
}

class StoredMobile {
  const StoredMobile({this.dialCode = '', this.subscriber = ''});

  final String dialCode;
  final String subscriber;
}

StoredMobile splitStoredMobile(String raw) {
  final match = RegExp(r'^\+(\d+)\s*(.*)$').firstMatch(raw.trim());
  if (match == null) {
    return StoredMobile(subscriber: raw.trim().replaceAll(RegExp(r'\D'), ''));
  }
  return StoredMobile(
    dialCode: match.group(1) ?? '',
    subscriber: (match.group(2) ?? '').replaceAll(RegExp(r'\D'), ''),
  );
}

String formatSiteSupervisorMobile({required String dialCode, required String subscriber}) {
  final digits = subscriber.replaceAll(RegExp(r'\D'), '');
  if (digits.isEmpty) return '';
  final code = dialCode.replaceAll(RegExp(r'\D'), '');
  if (code.isEmpty) return digits;
  return '+$code $digits';
}

List<int> sanitizeWeekOffDays(List<int> days) {
  final unique = days.where((day) => day >= 0 && day <= 6).toSet().toList()..sort();
  if (unique.length <= 5) return unique;
  return unique.take(5).toList();
}

Map<String, dynamic> buildSiteSupervisorPayload({
  required SiteSupervisorFormInput input,
  required List<Map<String, dynamic>> documents,
  List<String> removeDocumentIds = const [],
  String? profileImage,
  String? siteSupervisorId,
  Set<String> allowedSiteIds = const {},
}) {
  final present = input.isPresentSameAsPermanent
      ? (
          address: input.address.trim(),
          country: input.country.trim(),
          state: input.stateName.trim(),
          city: input.city.trim(),
          countryId: input.countryId.trim(),
          stateId: input.stateId.trim(),
          cityId: input.cityId.trim(),
        )
      : (
          address: input.presentAddress.trim(),
          country: input.presentCountry.trim(),
          state: input.presentState.trim(),
          city: input.presentCity.trim(),
          countryId: input.presentCountryId.trim(),
          stateId: input.presentStateId.trim(),
          cityId: input.presentCityId.trim(),
        );

  final siteIds = input.siteIds.where((id) => allowedSiteIds.isEmpty || allowedSiteIds.contains(id)).toList();
  final experience = int.tryParse(input.experience.trim());

  return {
    if (input.isEdit && siteSupervisorId != null) 'siteSupervisorId': siteSupervisorId,
    'name': input.name.trim(),
    'email': input.email.trim(),
    'mobile': input.mobile.trim(),
    if (!input.isEdit) 'password': input.password,
    if (input.supervisorNumber.trim().isNotEmpty) 'supervisorNumber': input.supervisorNumber.trim(),
    'gender': input.gender.trim(),
    'dateOfBirth': input.dateOfBirth.trim(),
    if (input.height.trim().isNotEmpty) 'height': input.height.trim(),
    if (input.weight.trim().isNotEmpty) 'weight': input.weight.trim(),
    'joinDate': input.joinDate.trim(),
    'address': input.address.trim(),
    'city': input.city.trim(),
    'state': input.stateName.trim(),
    'country': input.country.trim(),
    'countryId': input.countryId.trim(),
    'stateId': input.stateId.trim(),
    'cityId': input.cityId.trim(),
    if (input.notes.trim().isNotEmpty) 'notes': input.notes.trim(),
    'profileImage': profileImage,
    'nationality': input.nationality.trim(),
    'civilId': input.civilId.trim().isEmpty ? null : input.civilId.trim(),
    'civilIdExpiryDate': input.civilId.trim().isEmpty ? null : input.civilIdExpiryDate.trim(),
    'passportNumber': input.passportNumber.trim().isEmpty ? null : input.passportNumber.trim(),
    'passportExpiryDate': input.passportNumber.trim().isEmpty ? null : input.passportExpiryDate.trim(),
    'drivingLicence': input.drivingLicence.trim().isEmpty ? null : input.drivingLicence.trim(),
    'drivingLicenceExpiryDate': input.drivingLicence.trim().isEmpty ? null : input.drivingLicenceExpiryDate.trim(),
    'presentAddress': {
      'fullAddress': present.address,
      'country': present.country,
      'state': present.state,
      'city': present.city,
    },
    'presentAddressCountryId': present.countryId.isEmpty ? null : present.countryId,
    'presentAddressStateId': present.stateId.isEmpty ? null : present.stateId,
    'presentAddressCityId': present.cityId.isEmpty ? null : present.cityId,
    'isPresentSameAsPermanent': input.isPresentSameAsPermanent,
    'qualification': input.qualification.trim().isEmpty ? null : input.qualification.trim(),
    'experience': experience,
    'siteManagementIds': siteIds,
    'leavePolicyId': input.leavePolicyId.trim(),
    'weekOffDays': sanitizeWeekOffDays(input.weekOffDays),
    'siteSupervisorDocument': documents,
    if (input.isEdit) 'removeDocument': removeDocumentIds,
  };
}

bool siteSupervisorActionAllowed({
  required int? userType,
  required List<String> permissions,
  required List<String> requiredKeys,
}) {
  if (userType == UserType.company.value) return true;
  if (userType != UserType.companyRole.value) return false;
  return requiredKeys.every(permissions.contains);
}
