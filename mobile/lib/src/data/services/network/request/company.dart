import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'company.g.dart';

@JsonSerializable()
class DeleteSiteRequest extends Equatable {
  const DeleteSiteRequest({required this.siteId});

  factory DeleteSiteRequest.fromJson(Map<String, dynamic> json) => _$DeleteSiteRequestFromJson(json);

  final String siteId;

  @override
  List<Object?> get props => [siteId];

  Map<String, dynamic> toJson() => _$DeleteSiteRequestToJson(this);
}

@JsonSerializable(includeIfNull: false)
class AddSiteRequest extends Equatable {
  const AddSiteRequest({
    this.siteId,
    required this.name,
    required this.email,
    this.password,
    required this.mobile,
    this.city,
    this.state,
    required this.country,
    required this.countryId,
    this.stateId,
    this.cityId,
    required this.address,
    this.allowedRadius,
    this.latitude,
    this.longitude,
    this.displayAddress,
  });

  factory AddSiteRequest.fromJson(Map<String, dynamic> json) => _$AddSiteRequestFromJson(json);

  final String? siteId;
  final String name;
  final String email;
  final String? password;
  final String mobile;
  final String? city;
  final String? state;
  final String country;
  final String address;
  final String countryId;
  final String? stateId;
  final String? cityId;
  final double? allowedRadius;
  final double? latitude;
  final double? longitude;
  final String? displayAddress;

  @override
  List<Object?> get props => [
    siteId,
    name,
    email,
    password,
    mobile,
    cityId,
    city,
    state,
    country,
    stateId,
    countryId,
    cityId,
    allowedRadius,
    latitude,
    longitude,
    displayAddress,
  ];

  Map<String, dynamic> toJson() => _$AddSiteRequestToJson(this);
}

@JsonSerializable(includeIfNull: false)
class AddCompanyProfileRequest extends Equatable {
  const AddCompanyProfileRequest({
    required this.companyName,
    required this.address,
    required this.country,
    required this.countryId,
    this.city,
    this.state,
    this.stateId,
    this.cityId,
    required this.zipcode,
    this.attendanceTimezone,
    this.logo,
  });

  factory AddCompanyProfileRequest.fromJson(Map<String, dynamic> json) => _$AddCompanyProfileRequestFromJson(json);

  final String companyName;
  final String address;
  final String countryId;
  final String? stateId;
  final String? cityId;
  final String? city;
  final String? state;
  final String country;
  final String? zipcode;
  final String? attendanceTimezone;
  final String? logo;

  @override
  List<Object?> get props => [
    companyName,
    cityId,
    city,
    state,
    country,
    stateId,
    countryId,
    cityId,
    attendanceTimezone,
    logo,
  ];

  Map<String, dynamic> toJson() => _$AddCompanyProfileRequestToJson(this);
}
