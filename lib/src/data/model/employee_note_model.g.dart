// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'employee_note_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

EmployeeNoteData _$EmployeeNoteDataFromJson(Map<String, dynamic> json) =>
    EmployeeNoteData(
      id: json['_id'] as String?,
      title: json['title'] as String?,
      description: json['description'] as String?,
      userId: json['userId'] == null
          ? null
          : NoteUser.fromJson(json['userId'] as Map<String, dynamic>),
      createdBy: json['createdBy'] == null
          ? null
          : NoteUser.fromJson(json['createdBy'] as Map<String, dynamic>),
      createdByType: (json['createdByType'] as num?)?.toInt(),
      guardId: json['guardId'] == null
          ? null
          : NoteUser.fromJson(json['guardId'] as Map<String, dynamic>),
      siteId: json['siteId'] == null
          ? null
          : NoteSite.fromJson(json['siteId'] as Map<String, dynamic>),
      date: json['date'] == null
          ? null
          : DateTime.parse(json['date'] as String),
      createdAt: json['createdAt'] == null
          ? null
          : DateTime.parse(json['createdAt'] as String),
      updatedAt: json['updatedAt'] == null
          ? null
          : DateTime.parse(json['updatedAt'] as String),
      userType: (json['userType'] as num?)?.toInt(),
      guardName: json['guardName'] as String?,
      siteName: json['siteName'] as String?,
      companyName: json['companyName'] as String?,
      document: (json['document'] as List<dynamic>?)
          ?.map((e) => UploadFileResponse.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$EmployeeNoteDataToJson(EmployeeNoteData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'title': instance.title,
      'description': instance.description,
      'userId': instance.userId,
      'createdBy': instance.createdBy,
      'createdByType': instance.createdByType,
      'guardId': instance.guardId,
      'siteId': instance.siteId,
      'date': instance.date?.toIso8601String(),
      'createdAt': instance.createdAt?.toIso8601String(),
      'updatedAt': instance.updatedAt?.toIso8601String(),
      'userType': instance.userType,
      'guardName': instance.guardName,
      'siteName': instance.siteName,
      'companyName': instance.companyName,
      'document': instance.document,
    };

NoteUser _$NoteUserFromJson(Map<String, dynamic> json) => NoteUser(
  id: json['_id'] as String?,
  name: json['name'] as String?,
  email: json['email'] as String?,
  mobile: json['mobile'] as String?,
  profileImage: json['profileImage'] as String?,
  userType: (json['userType'] as num?)?.toInt(),
);

Map<String, dynamic> _$NoteUserToJson(NoteUser instance) => <String, dynamic>{
  '_id': instance.id,
  'name': instance.name,
  'email': instance.email,
  'mobile': instance.mobile,
  'profileImage': instance.profileImage,
  'userType': instance.userType,
};

NoteSite _$NoteSiteFromJson(Map<String, dynamic> json) =>
    NoteSite(id: json['_id'] as String?, name: json['name'] as String?);

Map<String, dynamic> _$NoteSiteToJson(NoteSite instance) => <String, dynamic>{
  '_id': instance.id,
  'name': instance.name,
};
