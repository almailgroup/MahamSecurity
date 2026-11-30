import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';

part 'guard_response_data.g.dart';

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

@JsonSerializable()
class GuardResponseData {
  GuardResponseData({
    this.id,
    this.name,
    this.email,
    this.mobile,
    this.companyId,
    this.profileImage,
    this.isActive,
    this.isDeleted,
    this.isDocumentExpired,
    this.address,
    this.createdAt,
    this.deletedAt,
    this.guard,
    this.guardType,
    this.guardDocuments,
    this.moduleType,
    this.siteId,
    this.leavePolicyId,
    this.nationalityDisplay,
    this.siteDetails,
    this.leavePolicyDetails,
    this.nationalityCountry,
    this.permanentAddressLocation,
    this.presentAddressLocation,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final String? mobile;
  final String? companyId;
  final String? moduleType;
  final String? profileImage;
  final int? isActive;
  final int? isDeleted;
  @JsonKey(fromJson: _boolFromJson)
  final bool? isDocumentExpired;
  final Address? address;
  final DateTime? createdAt;
  final DateTime? deletedAt;
  final Guard? guard;
  final GuardType? guardType;
  final List<DocumentResponseModel>? guardDocuments;
  final String? siteId;
  final String? leavePolicyId;
  final String? nationalityDisplay;
  final SiteDetails? siteDetails;
  final LeavePolicyDetails? leavePolicyDetails;
  final NationalityCountry? nationalityCountry;
  final AddressLocation? permanentAddressLocation;
  final AddressLocation? presentAddressLocation;

  String? get effectiveSiteId => siteId ?? guard?.siteId ?? siteDetails?.id;

  String get nameWithEmail {
    final cleanName = name?.trim() ?? '';
    final cleanEmail = email?.trim() ?? '';
    if (cleanName.isNotEmpty && cleanEmail.isNotEmpty) {
      return '$cleanName ($cleanEmail)';
    } else if (cleanName.isNotEmpty) {
      return cleanName;
    } else {
      return cleanEmail;
    }
  }

  factory GuardResponseData.fromJson(Map<String, dynamic> json) => _$GuardResponseDataFromJson(json);

  Map<String, dynamic> toJson() => _$GuardResponseDataToJson(this);

  GuardResponseData copyWith({
    String? id,
    String? name,
    String? email,
    String? mobile,
    String? companyId,
    String? moduleType,
    String? profileImage,
    int? isActive,
    int? isDeleted,
    bool? isDocumentExpired,
    Address? address,
    DateTime? createdAt,
    DateTime? deletedAt,
    Guard? guard,
    GuardType? guardType,
    List<DocumentResponseModel>? guardDocuments,
    String? siteId,
    String? leavePolicyId,
    String? nationalityDisplay,
    SiteDetails? siteDetails,
    LeavePolicyDetails? leavePolicyDetails,
    NationalityCountry? nationalityCountry,
    AddressLocation? permanentAddressLocation,
    AddressLocation? presentAddressLocation,
  }) {
    return GuardResponseData(
      id: id ?? this.id,
      name: name ?? this.name,
      email: email ?? this.email,
      mobile: mobile ?? this.mobile,
      companyId: companyId ?? this.companyId,
      moduleType: moduleType ?? this.moduleType,
      profileImage: profileImage ?? this.profileImage,
      isActive: isActive ?? this.isActive,
      isDeleted: isDeleted ?? this.isDeleted,
      isDocumentExpired: isDocumentExpired ?? this.isDocumentExpired,
      address: address ?? this.address,
      createdAt: createdAt ?? this.createdAt,
      deletedAt: deletedAt ?? this.deletedAt,
      guard: guard ?? this.guard,
      guardType: guardType ?? this.guardType,
      guardDocuments: guardDocuments ?? this.guardDocuments,
      siteId: siteId ?? this.siteId,
      leavePolicyId: leavePolicyId ?? this.leavePolicyId,
      nationalityDisplay: nationalityDisplay ?? this.nationalityDisplay,
      siteDetails: siteDetails ?? this.siteDetails,
      leavePolicyDetails: leavePolicyDetails ?? this.leavePolicyDetails,
      nationalityCountry: nationalityCountry ?? this.nationalityCountry,
      permanentAddressLocation: permanentAddressLocation ?? this.permanentAddressLocation,
      presentAddressLocation: presentAddressLocation ?? this.presentAddressLocation,
    );
  }
}

@JsonSerializable(includeIfNull: false)
class Address extends Equatable {
  const Address({
    required this.fullAddress,
    required this.country,
    required this.state,
    required this.city,
    required this.street,
    required this.zipCode,
    this.coordinates,
    this.displayAddress,
  });

  final String? fullAddress;
  final String? country;
  final String? state;
  final String? city;
  final String? street;
  final String? zipCode;
  final List<double>? coordinates;
  final String? displayAddress;

  factory Address.fromJson(Map<String, dynamic> json) => _$AddressFromJson(json);

  Map<String, dynamic> toJson() => _$AddressToJson(this);

  Address copyWith({
    String? fullAddress,
    String? country,
    String? state,
    String? city,
    String? street,
    String? zipCode,
    List<double>? coordinates,
    String? displayAddress,
  }) {
    return Address(
      fullAddress: fullAddress ?? this.fullAddress,
      country: country ?? this.country,
      state: state ?? this.state,
      city: city ?? this.city,
      street: street ?? this.street,
      zipCode: zipCode ?? this.zipCode,
      coordinates: coordinates ?? this.coordinates,
      displayAddress: displayAddress ?? this.displayAddress,
    );
  }

  @override
  List<Object?> get props => [fullAddress, country, state, city, street, zipCode, coordinates];
}

@JsonSerializable()
class Guard {
  Guard({
    required this.gender,
    required this.dateOfBirth,
    required this.height,
    required this.weight,
    required this.joinDate,
    required this.notes,
    this.guardNumber,
    this.passportNumber,
    this.passportExpiryDate,
    this.drivingLicence,
    this.drivingLicenceExpiryDate,
    this.qualification,
    this.experience,
    this.nationality,
    this.nationalityDisplay,
    this.civilId,
    this.civilIdExpiryDate,
    this.selfieReminderInterval,
    this.presentAddress,
    this.siteId,
    this.weekOffDays,
    this.leavePolicyId,
    this.assetReturnEnabled,
  });

  final String? gender;
  final DateTime? dateOfBirth;
  final String? height;
  final String? weight;
  final DateTime? joinDate;
  final String? notes;
  final String? guardNumber;
  final String? passportNumber;
  final String? passportExpiryDate;
  final String? drivingLicence;
  final String? drivingLicenceExpiryDate;
  final String? qualification;
  final int? experience;
  final String? nationality;
  final String? nationalityDisplay;
  final String? civilId;
  final String? civilIdExpiryDate;
  final int? selfieReminderInterval;
  final Address? presentAddress;
  final String? siteId;
  final List<int>? weekOffDays;
  final String? leavePolicyId;
  @JsonKey(fromJson: _boolFromJson)
  final bool? assetReturnEnabled;

  factory Guard.fromJson(Map<String, dynamic> json) => _$GuardFromJson(json);

  Map<String, dynamic> toJson() => _$GuardToJson(this);
}

@JsonSerializable()
class GuardType {
  GuardType({required this.id, required this.title, required this.isActive});

  @JsonKey(name: '_id')
  final String? id;
  final String? title;
  final int? isActive;

  factory GuardType.fromJson(Map<String, dynamic> json) => _$GuardTypeFromJson(json);

  Map<String, dynamic> toJson() => _$GuardTypeToJson(this);

  GuardType copyWith({String? id, String? title, int? isActive}) {
    return GuardType(id: id ?? this.id, title: title ?? this.title, isActive: isActive ?? this.isActive);
  }
}

@JsonSerializable()
class GuardCheckInResponse {
  GuardCheckInResponse({required this.id});

  @JsonKey(name: '_id')
  final String? id;

  factory GuardCheckInResponse.fromJson(Map<String, dynamic> json) => _$GuardCheckInResponseFromJson(json);

  Map<String, dynamic> toJson() => _$GuardCheckInResponseToJson(this);

  GuardCheckInResponse copyWith({String? id}) {
    return GuardCheckInResponse(id: id ?? this.id);
  }
}

@JsonSerializable()
class SiteDetails {
  SiteDetails({this.id, this.name, this.email});

  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;

  factory SiteDetails.fromJson(Map<String, dynamic> json) => _$SiteDetailsFromJson(json);

  Map<String, dynamic> toJson() => _$SiteDetailsToJson(this);
}

@JsonSerializable()
class LeavePolicyDetails {
  LeavePolicyDetails({this.id, this.policyName});

  @JsonKey(name: '_id')
  final String? id;
  final String? policyName;

  factory LeavePolicyDetails.fromJson(Map<String, dynamic> json) => _$LeavePolicyDetailsFromJson(json);

  Map<String, dynamic> toJson() => _$LeavePolicyDetailsToJson(this);
}

@JsonSerializable()
class NationalityCountry {
  NationalityCountry({this.id, this.code, this.name, this.nationality});

  @JsonKey(name: '_id')
  final String? id;
  final String? code;
  final String? name;
  final String? nationality;

  factory NationalityCountry.fromJson(Map<String, dynamic> json) => _$NationalityCountryFromJson(json);

  Map<String, dynamic> toJson() => _$NationalityCountryToJson(this);
}

@JsonSerializable()
class AddressLocation {
  AddressLocation({this.fullAddress, this.country, this.state, this.city});

  final String? fullAddress;
  final String? country;
  final String? state;
  final String? city;

  factory AddressLocation.fromJson(Map<String, dynamic> json) => _$AddressLocationFromJson(json);

  Map<String, dynamic> toJson() => _$AddressLocationToJson(this);
}
