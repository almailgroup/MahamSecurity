import 'package:json_annotation/json_annotation.dart';

part 'guard_response_data.g.dart';

@JsonSerializable()
class GuardResponseData {
  GuardResponseData({
    this.id,
    this.name,
    this.email,
    this.mobile,
    this.profileImage,
    this.isActive,
    this.address,
    this.createdAt,
    this.guard,
    this.guardType,
    this.guardDocuments,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final String? mobile;
  final dynamic profileImage;
  final int? isActive;
  final Address? address;
  final DateTime? createdAt;
  final Guard? guard;
  final GuardType? guardType;
  final List<GuardDocument>? guardDocuments;

  factory GuardResponseData.fromJson(Map<String, dynamic> json) => _$GuardResponseDataFromJson(json);

  Map<String, dynamic> toJson() => _$GuardResponseDataToJson(this);

}

@JsonSerializable()
class Address {
  Address({
    required this.fullAddress,
    required this.country,
    required this.state,
    required this.street,
    required this.zipCode,
  });

  final String? fullAddress;
  final String? country;
  final String? state;
  final String? street;
  final String? zipCode;

  factory Address.fromJson(Map<String, dynamic> json) => _$AddressFromJson(json);

  Map<String, dynamic> toJson() => _$AddressToJson(this);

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
  });

  final String? gender;
  final DateTime? dateOfBirth;
  final String? height;
  final String? weight;

  final DateTime? joinDate;
  final String? notes;

  factory Guard.fromJson(Map<String, dynamic> json) => _$GuardFromJson(json);

  Map<String, dynamic> toJson() => _$GuardToJson(this);

}

@JsonSerializable()
class GuardDocument {
  GuardDocument({
    required this.id,
    required this.name,
    required this.type,
    required this.fileUrl,
    required this.fileType,
    required this.fileSize,
    required this.thumbnail,
    required this.user,
    required this.isDeleted,
    required this.createdAt,
    required this.updatedAt,
    required this.v,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final int? type;
  final String? fileUrl;
  final String? fileType;
  final int? fileSize;
  final dynamic thumbnail;
  final String? user;
  final int? isDeleted;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  @JsonKey(name: '__v')
  final int? v;

  factory GuardDocument.fromJson(Map<String, dynamic> json) => _$GuardDocumentFromJson(json);

  Map<String, dynamic> toJson() => _$GuardDocumentToJson(this);

}

@JsonSerializable()
class GuardType {
  GuardType({
    required this.id,
    required this.title,
    required this.isActive,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? title;
  final int? isActive;

  factory GuardType.fromJson(Map<String, dynamic> json) => _$GuardTypeFromJson(json);

  Map<String, dynamic> toJson() => _$GuardTypeToJson(this);

}
