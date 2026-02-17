import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/services/network/response/guard_model.dart';

part 'user_model.g.dart';

@JsonSerializable()
final class UserData extends Equatable {
  const UserData({
    this.id,
    this.name = '',
    this.companyName = '',
    this.email = '',
    this.mobile,
    this.profileImage,
    this.gender,
    this.dateOfBirth,
    this.height,
    this.weight,
    this.language,
    this.guardType,
    this.joinDate,
    this.guardDetails,
    this.isActive,
    this.google2faStatus,
    this.google2faSecret,
    this.companyId,
    this.packageId,
    this.roleId,
    this.userType,
    this.lastLogin,
    this.walletBalance,
    this.address,
    this.countryId,
    this.stateId,
    this.notificationCount,
    this.createdAt,
    this.companyDetails,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String name;
  final String companyName;
  final String email;
  final String? mobile;
  final String? profileImage;
  final String? gender;
  final DateTime? dateOfBirth;
  final String? height;
  final String? weight;
  final String? language;
  final String? guardType;
  final DateTime? joinDate;
  final GuardData? guardDetails;
  final int? isActive;
  final int? google2faStatus;
  final dynamic google2faSecret;
  final String? companyId;
  final String? packageId;
  final String? roleId;
  final int? userType;
  final DateTime? lastLogin;
  final double? walletBalance;
  final AddressModel? address;
  final String? countryId;
  final String? stateId;
  final int? notificationCount;
  final DateTime? createdAt;
  final CompanyDetails? companyDetails;

  @override
  List<Object?> get props => [
    id,
    name,
    companyName,
    email,
    mobile,
    profileImage,
    gender,
    dateOfBirth,
    height,
    weight,
    language,
    guardType,
    guardDetails,
    joinDate,
    isActive,
    google2faStatus,
    google2faSecret,
    companyId,
    packageId,
    roleId,
    userType,
    lastLogin,
    walletBalance,
    address,
    countryId,
    stateId,
    notificationCount,
    createdAt,
    companyDetails,
  ];

  factory UserData.fromJson(Map<String, dynamic> json) => _$UserDataFromJson(json);

  Map<String, dynamic> toJson() => _$UserDataToJson(this);

  UserData copyWith({
    String? id,
    String? name,
    String? companyName,
    String? email,
    String? mobile,
    String? profileImage,
    String? gender,
    DateTime? dateOfBirth,
    String? height,
    String? weight,
    String? language,
    String? guardType,
    DateTime? joinDate,
    GuardData? guardDetails,
    int? isActive,
    int? google2faStatus,
    dynamic google2faSecret,
    String? companyId,
    String? packageId,
    String? roleId,
    int? userType,
    DateTime? lastLogin,
    double? walletBalance,
    AddressModel? address,
    String? countryId,
    String? stateId,
    int? notificationCount,
    DateTime? createdAt,
    CompanyDetails? companyDetails,
  }) {
    return UserData(
      id: id ?? this.id,
      name: name ?? this.name,
      companyName: companyName ?? this.companyName,
      email: email ?? this.email,
      mobile: mobile ?? this.mobile,
      profileImage: profileImage ?? this.profileImage,
      gender: gender ?? this.gender,
      dateOfBirth: dateOfBirth ?? this.dateOfBirth,
      height: height ?? this.height,
      weight: weight ?? this.weight,
      language: language ?? this.language,
      guardType: guardType ?? this.guardType,
      joinDate: joinDate ?? this.joinDate,
      guardDetails: guardDetails ?? this.guardDetails,
      isActive: isActive ?? this.isActive,
      google2faStatus: google2faStatus ?? this.google2faStatus,
      google2faSecret: google2faSecret ?? this.google2faSecret,
      companyId: companyId ?? this.companyId,
      packageId: packageId ?? this.packageId,
      roleId: roleId ?? this.roleId,
      userType: userType ?? this.userType,
      lastLogin: lastLogin ?? this.lastLogin,
      walletBalance: walletBalance ?? this.walletBalance,
      address: address ?? this.address,
      countryId: countryId ?? this.countryId,
      stateId: stateId ?? this.stateId,
      notificationCount: notificationCount ?? this.notificationCount,
      createdAt: createdAt ?? this.createdAt,
      companyDetails: companyDetails ?? this.companyDetails,
    );
  }
}

@JsonSerializable()
final class AddressModel {
  final String? fullAddress;
  final String? country;
  final String? state;
  final String? city;
  final String? street;
  final String? zipCode;

  AddressModel({this.fullAddress, this.country, this.state, this.street, this.zipCode, this.city});

  factory AddressModel.fromJson(Map<String, dynamic> json) => _$AddressModelFromJson(json);

  Map<String, dynamic> toJson() => _$AddressModelToJson(this);
}

@JsonSerializable()
final class CompanyDetails {
  @JsonKey(name: '_id')
  final String? id;
  final String? company;
  final AddressModel? address;
  final DateTime? createdAt;
  final String? companyName;
  final String? countryId;
  final String? stateId;
  final String? cityId;
  final String? logo;
  final DateTime? salaryUpdateAt;

  CompanyDetails({
    this.address,
    this.createdAt,
    this.logo,
    this.company,
    this.id,
    this.countryId,
    this.cityId,
    this.companyName,
    this.stateId,
    this.salaryUpdateAt,
  });

  factory CompanyDetails.fromJson(Map<String, dynamic> json) => _$CompanyDetailsFromJson(json);

  Map<String, dynamic> toJson() => _$CompanyDetailsToJson(this);

  CompanyDetails copyWith({
    String? id,
    String? company,
    AddressModel? address,
    DateTime? createdAt,
    String? companyName,
    String? countryId,
    String? stateId,
    String? cityId,
    String? logo,
    DateTime? salaryUpdateAt,
  }) {
    return CompanyDetails(
      id: id ?? this.id,
      company: company ?? this.company,
      address: address ?? this.address,
      createdAt: createdAt ?? this.createdAt,
      companyName: companyName ?? this.companyName,
      countryId: countryId ?? this.countryId,
      stateId: stateId ?? this.stateId,
      cityId: cityId ?? this.cityId,
      logo: logo ?? this.logo,
      salaryUpdateAt: salaryUpdateAt ?? this.salaryUpdateAt,
    );
  }
}
