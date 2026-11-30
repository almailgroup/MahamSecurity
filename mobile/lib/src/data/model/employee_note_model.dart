import 'package:json_annotation/json_annotation.dart';

import '../services/network/response/response.dart';

part 'employee_note_model.g.dart';

NoteSite? noteSiteFromJson(dynamic value) {
  if (value is Map<String, dynamic>) return NoteSite.fromJson(value);
  if (value is Map) return NoteSite.fromJson(Map<String, dynamic>.from(value));
  return null;
}

@JsonSerializable()
class EmployeeNoteData {
  @JsonKey(name: '_id')
  final String? id;
  final String? title;
  final String? description;
  final NoteUser? userId;
  final NoteUser? createdBy;
  final int? createdByType;
  @JsonKey(name: 'guardId')
  final NoteUser? guardId;
  final NoteSite? siteId;
  final DateTime? date;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final int? userType;
  final String? guardName;
  final String? siteName;
  final String? companyName;
  final List<UploadFileResponse>? document;

  EmployeeNoteData({
    this.id,
    this.title,
    this.description,
    this.userId,
    this.createdBy,
    this.createdByType,
    this.guardId,
    this.siteId,
    this.date,
    this.createdAt,
    this.updatedAt,
    this.userType,
    this.guardName,
    this.siteName,
    this.companyName,
    this.document,
  });

  String? get creatorId => createdBy?.id ?? userId?.id;

  factory EmployeeNoteData.fromJson(Map<String, dynamic> json) => _$EmployeeNoteDataFromJson(json);

  Map<String, dynamic> toJson() => _$EmployeeNoteDataToJson(this);
}

@JsonSerializable()
class NoteUser {
  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final String? mobile;
  final String? profileImage;
  final int? userType;

  NoteUser({this.id, this.name, this.email, this.mobile, this.profileImage, this.userType});

  factory NoteUser.fromJson(Map<String, dynamic> json) => _$NoteUserFromJson(json);

  Map<String, dynamic> toJson() => _$NoteUserToJson(this);
}

@JsonSerializable()
class NoteSite {
  @JsonKey(name: '_id')
  final String? id;
  final String? name;

  NoteSite({this.id, this.name});

  factory NoteSite.fromJson(Map<String, dynamic> json) => _$NoteSiteFromJson(json);

  Map<String, dynamic> toJson() => _$NoteSiteToJson(this);
}
