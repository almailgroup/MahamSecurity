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
  profileImage: json['profileImage'] as String?,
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
      ?.map((e) => DocumentResponseModel.fromJson(e as Map<String, dynamic>))
      .toList(),
  guardDocument: (json['guardDocument'] as List<dynamic>?)
      ?.map((e) => UploadFileResponse.fromJson(e as Map<String, dynamic>))
      .toList(),
  removeDocument: json['removeDocument'] as List<dynamic>?,
  guardId: json['guardId'] as String?,
  id: json['_id'] as String?,
  isDeleted: (json['isDeleted'] as num?)?.toInt(),
  weekoffDates: (json['weekoffDates'] as List<dynamic>?)
      ?.map((e) => WeekOffDate.fromJson(e as Map<String, dynamic>))
      .toList(),
  employeeId: json['employeeId'] as String?,
);

Map<String, dynamic> _$GuardDataToJson(GuardData instance) => <String, dynamic>{
  '_id': ?instance.id,
  'name': ?instance.name,
  'email': ?instance.email,
  'user': ?instance.user,
  'mobile': ?instance.mobile,
  'password': ?instance.password,
  'gender': ?instance.gender,
  'dateOfBirth': ?instance.dateOfBirth,
  'height': ?instance.height,
  'weight': ?instance.weight,
  'language': ?instance.language,
  'guardType': ?instance.guardType,
  'joinDate': ?instance.joinDate,
  'profileImage': ?instance.profileImage,
  'street': ?instance.street,
  'city': ?instance.city,
  'state': ?instance.state,
  'country': ?instance.country,
  'zipcode': ?instance.zipcode,
  'address': ?instance.address,
  'countryId': ?instance.countryId,
  'stateId': ?instance.stateId,
  'cityId': ?instance.cityId,
  'guardId': ?instance.guardId,
  'employeeId': ?instance.employeeId,
  'coordinates': ?instance.coordinates,
  'notes': ?instance.notes,
  'guardDocuments': ?instance.guardDocuments,
  'guardDocument': ?instance.guardDocument,
  'removeDocument': ?instance.removeDocument,
  'isDeleted': ?instance.isDeleted,
  'weekoffDates': ?instance.weekoffDates,
};

WeekOffDate _$WeekOffDateFromJson(Map<String, dynamic> json) => WeekOffDate(
  year: (json['year'] as num?)?.toInt(),
  weekOffDates: (json['weekoffDates'] as List<dynamic>?)
      ?.map((e) => e as String)
      .toList(),
);

Map<String, dynamic> _$WeekOffDateToJson(WeekOffDate instance) =>
    <String, dynamic>{
      'year': instance.year,
      'weekoffDates': instance.weekOffDates,
    };
