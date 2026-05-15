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
      weekoffDates: (json['weekoffDates'] as List<dynamic>?)
          ?.map((e) => WeekOffDate.fromJson(e as Map<String, dynamic>))
          .toList(),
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
      'address': instance.address,
      'createdAt': instance.createdAt?.toIso8601String(),
      'deletedAt': instance.deletedAt?.toIso8601String(),
      'guard': instance.guard,
      'guardType': instance.guardType,
      'guardDocuments': instance.guardDocuments,
      'weekoffDates': instance.weekoffDates,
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
);

Map<String, dynamic> _$AddressToJson(Address instance) => <String, dynamic>{
  'fullAddress': ?instance.fullAddress,
  'country': ?instance.country,
  'state': ?instance.state,
  'city': ?instance.city,
  'street': ?instance.street,
  'zipCode': ?instance.zipCode,
  'coordinates': ?instance.coordinates,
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
);

Map<String, dynamic> _$GuardToJson(Guard instance) => <String, dynamic>{
  'gender': instance.gender,
  'dateOfBirth': instance.dateOfBirth?.toIso8601String(),
  'height': instance.height,
  'weight': instance.weight,
  'joinDate': instance.joinDate?.toIso8601String(),
  'notes': instance.notes,
  'guardNumber': instance.guardNumber,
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
