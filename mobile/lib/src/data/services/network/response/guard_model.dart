import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';

part 'guard_model.g.dart';

bool? _boolFromJson(dynamic value) {
  if (value is bool) return value;
  if (value is num) return value != 0;
  if (value is String) {
    final normalized = value.trim().toLowerCase();
    if (normalized == 'true' || normalized == '1') return true;
    if (normalized == 'false' || normalized == '0') return false;
  }
  return null;
}

@JsonSerializable(includeIfNull: false)
final class GuardData {
  const GuardData({
    this.name,
    this.user,
    this.email,
    this.mobile,
    this.password,
    this.gender,
    this.dateOfBirth,
    this.profileImage,
    this.height,
    this.weight,
    this.language,
    this.guardType,
    this.joinDate,
    this.street,
    this.city,
    this.state,
    this.country,
    this.zipcode,
    this.address,
    this.countryId,
    this.stateId,
    this.cityId,
    this.coordinates,
    this.notes,
    this.guardDocuments,
    this.guardDocument,
    this.removeDocument,
    this.guardId,
    this.guardNumber,
    this.id,
    this.isDeleted,
    this.weekOffDays,
    this.passportNumber,
    this.passportExpiryDate,
    this.drivingLicence,
    this.drivingLicenceExpiryDate,
    this.qualification,
    this.experience,
    this.siteId,
    this.nationality,
    this.nationalityId,
    this.civilId,
    this.civilIdExpiryDate,
    this.selfieReminderInterval,
    this.presentAddress,
    this.presentAddressCountryId,
    this.presentAddressStateId,
    this.presentAddressCityId,
    this.leavePolicyId,
    this.assetReturnEnabled,
  });

  factory GuardData.fromJson(Map<String, dynamic> json) => _$GuardDataFromJson(json);
  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final String? user;
  final String? mobile;
  final String? password;
  final String? gender;
  final String? dateOfBirth;
  final String? height;
  final String? weight;
  final String? language;
  final String? guardType;
  final String? joinDate;
  final String? profileImage;
  final String? street;
  final String? city;
  final String? state;
  final String? country;
  final String? zipcode;
  final String? address;
  final String? countryId;
  final String? stateId;
  final String? cityId;
  final String? guardId;
  final String? guardNumber;
  final List<double>? coordinates;
  final String? notes;
  final List<DocumentResponseModel>? guardDocuments;
  final List<UploadFileResponse>? guardDocument;
  final List<dynamic>? removeDocument;
  final int? isDeleted;
  final List<int>? weekOffDays;
  final String? passportNumber;
  final String? passportExpiryDate;
  final String? drivingLicence;
  final String? drivingLicenceExpiryDate;
  final String? qualification;
  final int? experience;
  @JsonKey(name: 'siteManagementId')
  final String? siteId;
  final String? nationality;
  final String? nationalityId;
  final String? civilId;
  final String? civilIdExpiryDate;
  final int? selfieReminderInterval;
  final PresentAddress? presentAddress;
  final String? presentAddressCountryId;
  final String? presentAddressStateId;
  final String? presentAddressCityId;
  final String? leavePolicyId;
  @JsonKey(fromJson: _boolFromJson)
  final bool? assetReturnEnabled;

  List<Object?> get props => [
    id,
    name,
    email,
    mobile,
    password,
    gender,
    user,
    dateOfBirth,
    height,
    weight,
    language,
    profileImage,
    guardType,
    joinDate,
    street,
    city,
    state,
    country,
    zipcode,
    address,
    countryId,
    stateId,
    cityId,
    coordinates,
    notes,
    guardDocuments,
    guardDocument,
    removeDocument,
    isDeleted,
    weekOffDays,
    guardId,
    guardNumber,
    passportNumber,
    passportExpiryDate,
    drivingLicence,
    drivingLicenceExpiryDate,
    qualification,
    experience,
    siteId,
    nationality,
    nationalityId,
    civilId,
    civilIdExpiryDate,
    selfieReminderInterval,
    presentAddress,
    presentAddressCountryId,
    presentAddressStateId,
    presentAddressCityId,
    leavePolicyId,
    assetReturnEnabled,
  ];

  Map<String, dynamic> toJson() => _$GuardDataToJson(this);

  GuardData copyWith({
    String? id,
    String? name,
    String? email,
    String? user,
    String? mobile,
    String? password,
    String? gender,
    String? dateOfBirth,
    String? height,
    String? weight,
    String? language,
    String? guardType,
    String? joinDate,
    String? profileImage,
    String? street,
    String? city,
    String? state,
    String? country,
    String? zipcode,
    String? address,
    String? countryId,
    String? stateId,
    String? cityId,
    String? guardId,
    String? guardNumber,
    List<double>? coordinates,
    String? notes,
    List<DocumentResponseModel>? guardDocuments,
    List<UploadFileResponse>? guardDocument,
    List<dynamic>? removeDocument,
    int? isDeleted,
    List<int>? weekOffDays,
    String? passportNumber,
    String? passportExpiryDate,
    String? drivingLicence,
    String? drivingLicenceExpiryDate,
    String? qualification,
    int? experience,
    String? siteId,
    String? nationality,
    String? nationalityId,
    String? civilId,
    String? civilIdExpiryDate,
    int? selfieReminderInterval,
    PresentAddress? presentAddress,
    String? presentAddressCountryId,
    String? presentAddressStateId,
    String? presentAddressCityId,
    String? leavePolicyId,
    bool? assetReturnEnabled,
  }) {
    return GuardData(
      id: id ?? this.id,
      name: name ?? this.name,
      email: email ?? this.email,
      user: user ?? this.user,
      mobile: mobile ?? this.mobile,
      password: password ?? this.password,
      gender: gender ?? this.gender,
      dateOfBirth: dateOfBirth ?? this.dateOfBirth,
      height: height ?? this.height,
      weight: weight ?? this.weight,
      language: language ?? this.language,
      guardType: guardType ?? this.guardType,
      joinDate: joinDate ?? this.joinDate,
      profileImage: profileImage ?? this.profileImage,
      street: street ?? this.street,
      city: city ?? this.city,
      state: state ?? this.state,
      country: country ?? this.country,
      zipcode: zipcode ?? this.zipcode,
      address: address ?? this.address,
      countryId: countryId ?? this.countryId,
      stateId: stateId ?? this.stateId,
      cityId: cityId ?? this.cityId,
      guardId: guardId ?? this.guardId,
      guardNumber: guardNumber ?? this.guardNumber,
      coordinates: coordinates ?? this.coordinates,
      notes: notes ?? this.notes,
      guardDocuments: guardDocuments ?? this.guardDocuments,
      guardDocument: guardDocument ?? this.guardDocument,
      removeDocument: removeDocument ?? this.removeDocument,
      isDeleted: isDeleted ?? this.isDeleted,
      weekOffDays: weekOffDays ?? this.weekOffDays,
      passportNumber: passportNumber ?? this.passportNumber,
      passportExpiryDate: passportExpiryDate ?? this.passportExpiryDate,
      drivingLicence: drivingLicence ?? this.drivingLicence,
      drivingLicenceExpiryDate: drivingLicenceExpiryDate ?? this.drivingLicenceExpiryDate,
      qualification: qualification ?? this.qualification,
      experience: experience ?? this.experience,
      siteId: siteId ?? this.siteId,
      nationality: nationality ?? this.nationality,
      nationalityId: nationalityId ?? this.nationalityId,
      civilId: civilId ?? this.civilId,
      civilIdExpiryDate: civilIdExpiryDate ?? this.civilIdExpiryDate,
      selfieReminderInterval: selfieReminderInterval ?? this.selfieReminderInterval,
      presentAddress: presentAddress ?? this.presentAddress,
      presentAddressCountryId: presentAddressCountryId ?? this.presentAddressCountryId,
      presentAddressStateId: presentAddressStateId ?? this.presentAddressStateId,
      presentAddressCityId: presentAddressCityId ?? this.presentAddressCityId,
      leavePolicyId: leavePolicyId ?? this.leavePolicyId,
      assetReturnEnabled: assetReturnEnabled ?? this.assetReturnEnabled,
    );
  }
}

@JsonSerializable()
class WeekOffDate extends Equatable {
  final int? year;
  @JsonKey(name: 'weekoffDates')
  final List<String>? weekOffDates;

  const WeekOffDate({this.year, this.weekOffDates});

  @override
  List<Object?> get props => [];

  factory WeekOffDate.fromJson(Map<String, dynamic> json) => _$WeekOffDateFromJson(json);

  Map<String, dynamic> toJson() => _$WeekOffDateToJson(this);
}

@JsonSerializable(includeIfNull: false)
class PresentAddress extends Equatable {
  final String? fullAddress;
  final String? country;
  final String? state;
  final String? city;

  const PresentAddress({this.fullAddress, this.country, this.state, this.city});

  @override
  List<Object?> get props => [fullAddress, country, state, city];

  factory PresentAddress.fromJson(Map<String, dynamic> json) => _$PresentAddressFromJson(json);

  Map<String, dynamic> toJson() => _$PresentAddressToJson(this);
}

