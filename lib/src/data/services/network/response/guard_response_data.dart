import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/data/services/network/response/guard_model.dart';

part 'guard_response_data.g.dart';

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
    this.address,
    this.createdAt,
    this.deletedAt,
    this.guard,
    this.guardType,
    this.guardDocuments,
    this.moduleType,
    this.weekoffDates,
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
  final Address? address;
  final DateTime? createdAt;
  final DateTime? deletedAt;
  final Guard? guard;
  final GuardType? guardType;
  final List<DocumentResponseModel>? guardDocuments;
  final List<WeekOffDate>? weekoffDates;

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
    Address? address,
    DateTime? createdAt,
    DateTime? deletedAt,
    Guard? guard,
    GuardType? guardType,
    List<DocumentResponseModel>? guardDocuments,
    List<WeekOffDate>? weekoffDates,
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
      address: address ?? this.address,
      createdAt: createdAt ?? this.createdAt,
      deletedAt: deletedAt ?? this.deletedAt,
      guard: guard ?? this.guard,
      guardType: guardType ?? this.guardType,
      guardDocuments: guardDocuments ?? this.guardDocuments,
      weekoffDates: weekoffDates ?? this.weekoffDates,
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
  });

  final String? fullAddress;
  final String? country;
  final String? state;
  final String? city;
  final String? street;
  final String? zipCode;
  final List<double>? coordinates;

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
  }) {
    return Address(
      fullAddress: fullAddress ?? this.fullAddress,
      country: country ?? this.country,
      state: state ?? this.state,
      city: city ?? this.city,
      street: street ?? this.street,
      zipCode: zipCode ?? this.zipCode,
      coordinates: coordinates ?? this.coordinates,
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
  });

  final String? gender;
  final DateTime? dateOfBirth;
  final String? height;
  final String? weight;
  final DateTime? joinDate;
  final String? notes;
  final String? guardNumber;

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
