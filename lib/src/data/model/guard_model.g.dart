// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'guard_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

GuardData _$GuardDataFromJson(Map<String, dynamic> json) => GuardData(
  name: json['name'] as String,
  email: json['email'] as String,
  mobile: json['mobile'] as String,
  password: json['password'] as String,
  gender: json['gender'] as String,
  dateOfBirth: json['dateOfBirth'] as String,
  height: json['height'] as String,
  weight: json['weight'] as String,
  language: json['language'] as String,
  guardType: json['guardType'] as String,
  joinDate: json['joinDate'] as String,
  street: json['street'] as String,
  city: json['city'] as String,
  state: json['state'] as String,
  country: json['country'] as String,
  zipcode: json['zipcode'] as String,
  address: json['address'] as String,
  countryId: json['countryId'] as String,
  stateId: json['stateId'] as String,
  cityId: json['cityId'] as String,
  coordinates:
      (json['coordinates'] as List<dynamic>)
          .map((e) => (e as num).toDouble())
          .toList(),
  notes: json['notes'] as String,
  guardDocument:
      (json['guardDocument'] as List<dynamic>)
          .map((e) => GuardDocument.fromJson(e as Map<String, dynamic>))
          .toList(),
);

Map<String, dynamic> _$GuardDataToJson(GuardData instance) => <String, dynamic>{
  'name': instance.name,
  'email': instance.email,
  'mobile': instance.mobile,
  'password': instance.password,
  'gender': instance.gender,
  'dateOfBirth': instance.dateOfBirth,
  'height': instance.height,
  'weight': instance.weight,
  'language': instance.language,
  'guardType': instance.guardType,
  'joinDate': instance.joinDate,
  'street': instance.street,
  'city': instance.city,
  'state': instance.state,
  'country': instance.country,
  'zipcode': instance.zipcode,
  'address': instance.address,
  'countryId': instance.countryId,
  'stateId': instance.stateId,
  'cityId': instance.cityId,
  'coordinates': instance.coordinates,
  'notes': instance.notes,
  'guardDocument': instance.guardDocument.map((e) => e.toJson()).toList(),
};

GuardDocument _$GuardDocumentFromJson(Map<String, dynamic> json) =>
    GuardDocument(
      name: json['name'] as String,
      size: (json['size'] as num).toInt(),
      type: json['type'] as String,
      path: json['path'] as String,
      thumbnail: json['thumbnail'] as String?,
    );

Map<String, dynamic> _$GuardDocumentToJson(GuardDocument instance) =>
    <String, dynamic>{
      'name': instance.name,
      'size': instance.size,
      'type': instance.type,
      'path': instance.path,
      'thumbnail': instance.thumbnail,
    };
