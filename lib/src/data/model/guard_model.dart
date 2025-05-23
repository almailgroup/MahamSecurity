import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/core.dart';

part 'guard_model.g.dart';

@JsonSerializable(explicitToJson: true)
final class GuardData {
  const GuardData({
    required this.name,
    required this.email,
    required this.mobile,
    required this.password,
    required this.gender,
    required this.dateOfBirth,
    required this.height,
    required this.weight,
    required this.language,
    required this.guardType,
    required this.joinDate,
    required this.street,
    required this.city,
    required this.state,
    required this.country,
    required this.zipcode,
    required this.address,
    required this.countryId,
    required this.stateId,
    required this.cityId,
    required this.coordinates,
    required this.notes,
    required this.guardDocument,
  });

  factory GuardData.fromJson(Map<String, dynamic> json) => _$GuardDataFromJson(json);

  final String name;
  final String email;
  final String mobile;
  final String password;
  final String gender;
  final String dateOfBirth;
  final String height;
  final String weight;
  final String language;
  final String guardType;
  final String joinDate;
  final String street;
  final String city;
  final String state;
  final String country;
  final String zipcode;
  final String address;
  final String countryId;
  final String stateId;
  final String cityId;
  final List<double> coordinates;
  final String notes;
  final List<GuardDocument> guardDocument;

  @override
  List<Object?> get props => [
    name,
    email,
    mobile,
    password,
    gender,
    dateOfBirth,
    height,
    weight,
    language,
    guardType,
    joinDate,
    street,
    city,
    state,
    country,
    zipcode,
    address,
    countryId,
    stateId,
    cityId,
    coordinates,
    notes,
    guardDocument,
  ];

  Map<String, dynamic> toJson() => _$GuardDataToJson(this);
}

@JsonSerializable()
final class GuardDocument {
  const GuardDocument({required this.name, required this.size, required this.type, required this.path, this.thumbnail});

  factory GuardDocument.fromJson(Map<String, dynamic> json) => _$GuardDocumentFromJson(json);

  final String name;
  final int size;
  final String type;
  final String path;
  final String? thumbnail;

  Map<String, dynamic> toJson() => _$GuardDocumentToJson(this);
}
