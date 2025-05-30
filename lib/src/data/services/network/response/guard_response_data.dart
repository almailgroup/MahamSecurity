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
    this.moduleType,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final String? mobile;
  final String? moduleType;
  final dynamic profileImage;
  final int? isActive;
  final Address? address;
  final DateTime? createdAt;
  final Guard? guard;
  final GuardType? guardType;
  final List<GuardDocument>? guardDocuments;

  factory GuardResponseData.fromJson(Map<String, dynamic> json) => _$GuardResponseDataFromJson(json);

  Map<String, dynamic> toJson() => _$GuardResponseDataToJson(this);

  GuardResponseData copyWith({
    String? id,
    String? name,
    String? email,
    String? mobile,
    String? moduleType,
    dynamic profileImage,
    int? isActive,
    Address? address,
    DateTime? createdAt,
    Guard? guard,
    GuardType? guardType,
    List<GuardDocument>? guardDocuments,
  }) {
    return GuardResponseData(
      id: id ?? this.id,
      name: name ?? this.name,
      email: email ?? this.email,
      mobile: mobile ?? this.mobile,
      moduleType: moduleType ?? this.moduleType,
      profileImage: profileImage ?? this.profileImage,
      isActive: isActive ?? this.isActive,
      address: address ?? this.address,
      createdAt: createdAt ?? this.createdAt,
      guard: guard ?? this.guard,
      guardType: guardType ?? this.guardType,
      guardDocuments: guardDocuments ?? this.guardDocuments,
    );
  }

}

@JsonSerializable()
class Address {
  Address({
    required this.fullAddress,
    required this.country,
    required this.state,
    required this.city,
    required this.street,
    required this.zipCode,
  });

  final String? fullAddress;
  final String? country;
  final String? state;
  final String? city;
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
    this.id,
    this.name,
    this.type,
    this.fileUrl,
    this.fileType,
    this.fileSize,
    this.thumbnail,
    this.user,
    this.isDeleted,
    this.createdAt,
    this.updatedAt,
    this.v,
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

  GuardType copyWith({
    String? id,
    String? title,
    int? isActive,
  }) {
    return GuardType(
      id: id ?? this.id,
      title: title ?? this.title,
      isActive: isActive ?? this.isActive,
    );
  }

}
