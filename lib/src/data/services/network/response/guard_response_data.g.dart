// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'guard_response_data.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

GuardResponseData _$GuardResponseDataFromJson(Map<String, dynamic> json) =>
    GuardResponseData(
      id: json['_id'] as String?,
      name: json['name'] as String?,
      email: json['email'] as String?,
      mobile: json['mobile'] as String?,
      companyId: json['companyId'] as String?,
      profileImage: json['profileImage'] as String?,
      isActive: (json['isActive'] as num?)?.toInt(),
      isDeleted: (json['isDeleted'] as num?)?.toInt(),
      isDocumentExpired: _boolFromJson(json['isDocumentExpired']),
      address: json['address'] == null
          ? null
          : Address.fromJson(json['address'] as Map<String, dynamic>),
      createdAt: json['createdAt'] == null
          ? null
          : DateTime.parse(json['createdAt'] as String),
      deletedAt: json['deletedAt'] == null
          ? null
          : DateTime.parse(json['deletedAt'] as String),
      guard: json['guard'] == null
          ? null
          : Guard.fromJson(json['guard'] as Map<String, dynamic>),
      guardType: json['guardType'] == null
          ? null
          : GuardType.fromJson(json['guardType'] as Map<String, dynamic>),
      guardDocuments: (json['guardDocuments'] as List<dynamic>?)
          ?.map(
            (e) => DocumentResponseModel.fromJson(e as Map<String, dynamic>),
          )
          .toList(),
      moduleType: json['moduleType'] as String?,
      siteId: json['siteId'] as String?,
      leavePolicyId: json['leavePolicyId'] as String?,
      nationalityDisplay: json['nationalityDisplay'] as String?,
      siteDetails: json['siteDetails'] == null
          ? null
          : SiteDetails.fromJson(json['siteDetails'] as Map<String, dynamic>),
      leavePolicyDetails: json['leavePolicyDetails'] == null
          ? null
          : LeavePolicyDetails.fromJson(
              json['leavePolicyDetails'] as Map<String, dynamic>,
            ),
      nationalityCountry: json['nationalityCountry'] == null
          ? null
          : NationalityCountry.fromJson(
              json['nationalityCountry'] as Map<String, dynamic>,
            ),
      permanentAddressLocation: json['permanentAddressLocation'] == null
          ? null
          : AddressLocation.fromJson(
              json['permanentAddressLocation'] as Map<String, dynamic>,
            ),
      presentAddressLocation: json['presentAddressLocation'] == null
          ? null
          : AddressLocation.fromJson(
              json['presentAddressLocation'] as Map<String, dynamic>,
            ),
    );

Map<String, dynamic> _$GuardResponseDataToJson(GuardResponseData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'name': instance.name,
      'email': instance.email,
      'mobile': instance.mobile,
      'companyId': instance.companyId,
      'moduleType': instance.moduleType,
      'profileImage': instance.profileImage,
      'isActive': instance.isActive,
      'isDeleted': instance.isDeleted,
      'isDocumentExpired': instance.isDocumentExpired,
      'address': instance.address,
      'createdAt': instance.createdAt?.toIso8601String(),
      'deletedAt': instance.deletedAt?.toIso8601String(),
      'guard': instance.guard,
      'guardType': instance.guardType,
      'guardDocuments': instance.guardDocuments,
      'siteId': instance.siteId,
      'leavePolicyId': instance.leavePolicyId,
      'nationalityDisplay': instance.nationalityDisplay,
      'siteDetails': instance.siteDetails,
      'leavePolicyDetails': instance.leavePolicyDetails,
      'nationalityCountry': instance.nationalityCountry,
      'permanentAddressLocation': instance.permanentAddressLocation,
      'presentAddressLocation': instance.presentAddressLocation,
    };

Address _$AddressFromJson(Map<String, dynamic> json) => Address(
  fullAddress: json['fullAddress'] as String?,
  country: json['country'] as String?,
  state: json['state'] as String?,
  city: json['city'] as String?,
  street: json['street'] as String?,
  zipCode: json['zipCode'] as String?,
  coordinates: (json['coordinates'] as List<dynamic>?)
      ?.map((e) => (e as num).toDouble())
      .toList(),
  displayAddress: json['displayAddress'] as String?,
);

Map<String, dynamic> _$AddressToJson(Address instance) => <String, dynamic>{
  'fullAddress': ?instance.fullAddress,
  'country': ?instance.country,
  'state': ?instance.state,
  'city': ?instance.city,
  'street': ?instance.street,
  'zipCode': ?instance.zipCode,
  'coordinates': ?instance.coordinates,
  'displayAddress': ?instance.displayAddress,
};

Guard _$GuardFromJson(Map<String, dynamic> json) => Guard(
  gender: json['gender'] as String?,
  dateOfBirth: json['dateOfBirth'] == null
      ? null
      : DateTime.parse(json['dateOfBirth'] as String),
  height: json['height'] as String?,
  weight: json['weight'] as String?,
  joinDate: json['joinDate'] == null
      ? null
      : DateTime.parse(json['joinDate'] as String),
  notes: json['notes'] as String?,
  guardNumber: json['guardNumber'] as String?,
  passportNumber: json['passportNumber'] as String?,
  passportExpiryDate: json['passportExpiryDate'] as String?,
  drivingLicence: json['drivingLicence'] as String?,
  drivingLicenceExpiryDate: json['drivingLicenceExpiryDate'] as String?,
  qualification: json['qualification'] as String?,
  experience: (json['experience'] as num?)?.toInt(),
  nationality: json['nationality'] as String?,
  nationalityDisplay: json['nationalityDisplay'] as String?,
  civilId: json['civilId'] as String?,
  civilIdExpiryDate: json['civilIdExpiryDate'] as String?,
  selfieReminderInterval: (json['selfieReminderInterval'] as num?)?.toInt(),
  presentAddress: json['presentAddress'] == null
      ? null
      : Address.fromJson(json['presentAddress'] as Map<String, dynamic>),
  siteId: json['siteId'] as String?,
  weekOffDays: (json['weekOffDays'] as List<dynamic>?)
      ?.map((e) => (e as num).toInt())
      .toList(),
  leavePolicyId: json['leavePolicyId'] as String?,
  assetReturnEnabled: _boolFromJson(json['assetReturnEnabled']),
);

Map<String, dynamic> _$GuardToJson(Guard instance) => <String, dynamic>{
  'gender': instance.gender,
  'dateOfBirth': instance.dateOfBirth?.toIso8601String(),
  'height': instance.height,
  'weight': instance.weight,
  'joinDate': instance.joinDate?.toIso8601String(),
  'notes': instance.notes,
  'guardNumber': instance.guardNumber,
  'passportNumber': instance.passportNumber,
  'passportExpiryDate': instance.passportExpiryDate,
  'drivingLicence': instance.drivingLicence,
  'drivingLicenceExpiryDate': instance.drivingLicenceExpiryDate,
  'qualification': instance.qualification,
  'experience': instance.experience,
  'nationality': instance.nationality,
  'nationalityDisplay': instance.nationalityDisplay,
  'civilId': instance.civilId,
  'civilIdExpiryDate': instance.civilIdExpiryDate,
  'selfieReminderInterval': instance.selfieReminderInterval,
  'presentAddress': instance.presentAddress,
  'siteId': instance.siteId,
  'weekOffDays': instance.weekOffDays,
  'leavePolicyId': instance.leavePolicyId,
  'assetReturnEnabled': instance.assetReturnEnabled,
};

GuardType _$GuardTypeFromJson(Map<String, dynamic> json) => GuardType(
  id: json['_id'] as String?,
  title: json['title'] as String?,
  isActive: (json['isActive'] as num?)?.toInt(),
);

Map<String, dynamic> _$GuardTypeToJson(GuardType instance) => <String, dynamic>{
  '_id': instance.id,
  'title': instance.title,
  'isActive': instance.isActive,
};

GuardCheckInResponse _$GuardCheckInResponseFromJson(
  Map<String, dynamic> json,
) => GuardCheckInResponse(id: json['_id'] as String?);

Map<String, dynamic> _$GuardCheckInResponseToJson(
  GuardCheckInResponse instance,
) => <String, dynamic>{'_id': instance.id};

SiteDetails _$SiteDetailsFromJson(Map<String, dynamic> json) => SiteDetails(
  id: json['_id'] as String?,
  name: json['name'] as String?,
  email: json['email'] as String?,
);

Map<String, dynamic> _$SiteDetailsToJson(SiteDetails instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'name': instance.name,
      'email': instance.email,
    };

LeavePolicyDetails _$LeavePolicyDetailsFromJson(Map<String, dynamic> json) =>
    LeavePolicyDetails(
      id: json['_id'] as String?,
      policyName: json['policyName'] as String?,
    );

Map<String, dynamic> _$LeavePolicyDetailsToJson(LeavePolicyDetails instance) =>
    <String, dynamic>{'_id': instance.id, 'policyName': instance.policyName};

NationalityCountry _$NationalityCountryFromJson(Map<String, dynamic> json) =>
    NationalityCountry(
      id: json['_id'] as String?,
      code: json['code'] as String?,
      name: json['name'] as String?,
      nationality: json['nationality'] as String?,
    );

Map<String, dynamic> _$NationalityCountryToJson(NationalityCountry instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'code': instance.code,
      'name': instance.name,
      'nationality': instance.nationality,
    };

AddressLocation _$AddressLocationFromJson(Map<String, dynamic> json) =>
    AddressLocation(
      fullAddress: json['fullAddress'] as String?,
      country: json['country'] as String?,
      state: json['state'] as String?,
      city: json['city'] as String?,
    );

Map<String, dynamic> _$AddressLocationToJson(AddressLocation instance) =>
    <String, dynamic>{
      'fullAddress': instance.fullAddress,
      'country': instance.country,
      'state': instance.state,
      'city': instance.city,
    };
