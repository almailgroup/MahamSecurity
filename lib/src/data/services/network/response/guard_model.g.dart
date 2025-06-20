// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'guard_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

GuardData _$GuardDataFromJson(Map<String, dynamic> json) => GuardData(
      name: json['name'] as String?,
      user: json['user'] as String?,
      email: json['email'] as String?,
      mobile: json['mobile'] as String?,
      password: json['password'] as String?,
      gender: json['gender'] as String?,
      dateOfBirth: json['dateOfBirth'] as String?,
      height: json['height'] as String?,
      weight: json['weight'] as String?,
      language: json['language'] as String?,
      guardType: json['guardType'] as String?,
      joinDate: json['joinDate'] as String?,
      street: json['street'] as String?,
      city: json['city'] as String?,
      state: json['state'] as String?,
      country: json['country'] as String?,
      zipcode: json['zipcode'] as String?,
      address: json['address'] as String?,
      countryId: json['countryId'] as String?,
      stateId: json['stateId'] as String?,
      cityId: json['cityId'] as String?,
      coordinates: (json['coordinates'] as List<dynamic>?)
          ?.map((e) => (e as num).toDouble())
          .toList(),
      notes: json['notes'] as String?,
      guardDocuments: (json['guardDocuments'] as List<dynamic>?)
          ?.map(
              (e) => DocumentResponseModel.fromJson(e as Map<String, dynamic>))
          .toList(),
      guardDocument: (json['guardDocument'] as List<dynamic>?)
          ?.map((e) => UploadFileResponse.fromJson(e as Map<String, dynamic>))
          .toList(),
      removeDocument: json['removeDocument'] as List<dynamic>?,
      guardId: json['guardId'] as String?,
      id: json['_id'] as String?,
    );

Map<String, dynamic> _$GuardDataToJson(GuardData instance) => <String, dynamic>{
      if (instance.id case final value?) '_id': value,
      if (instance.name case final value?) 'name': value,
      if (instance.email case final value?) 'email': value,
      if (instance.user case final value?) 'user': value,
      if (instance.mobile case final value?) 'mobile': value,
      if (instance.password case final value?) 'password': value,
      if (instance.gender case final value?) 'gender': value,
      if (instance.dateOfBirth case final value?) 'dateOfBirth': value,
      if (instance.height case final value?) 'height': value,
      if (instance.weight case final value?) 'weight': value,
      if (instance.language case final value?) 'language': value,
      if (instance.guardType case final value?) 'guardType': value,
      if (instance.joinDate case final value?) 'joinDate': value,
      if (instance.street case final value?) 'street': value,
      if (instance.city case final value?) 'city': value,
      if (instance.state case final value?) 'state': value,
      if (instance.country case final value?) 'country': value,
      if (instance.zipcode case final value?) 'zipcode': value,
      if (instance.address case final value?) 'address': value,
      if (instance.countryId case final value?) 'countryId': value,
      if (instance.stateId case final value?) 'stateId': value,
      if (instance.cityId case final value?) 'cityId': value,
      if (instance.guardId case final value?) 'guardId': value,
      if (instance.coordinates case final value?) 'coordinates': value,
      if (instance.notes case final value?) 'notes': value,
      if (instance.guardDocuments case final value?) 'guardDocuments': value,
      if (instance.guardDocument case final value?) 'guardDocument': value,
      if (instance.removeDocument case final value?) 'removeDocument': value,
    };
