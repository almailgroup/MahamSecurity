import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';

part 'site_list_model.g.dart';

@JsonSerializable()
final class SiteData extends BaseEntity {
  const SiteData({
    required super.id,
    this.name,
    this.mobile,
    this.email,
    this.profileImage,
    this.expiryDate,
    this.isActive,
    this.address,
    this.location,
    this.createdAt,
    this.updatedAt,
    this.isDeleted,
    this.allowedRadius,
    this.qrKey,
  });

  factory SiteData.fromJson(Map<String, dynamic> json) => _$SiteDataFromJson(json);

  final String? name;
  final String? mobile;
  final String? email;
  final String? profileImage;
  final String? expiryDate;
  final int? isActive;
  final Address? address;
  final Location? location;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final int? isDeleted;
  final double? allowedRadius;
  final String? qrKey;

  String get nameWithEmail {
    final cleanName = name?.trim() ?? '';
    final cleanEmail = email?.trim() ?? '';
    if (cleanName.isNotEmpty && cleanEmail.isNotEmpty) {
      return '$cleanName ($cleanEmail)';
    } else if (cleanName.isNotEmpty) {
      return cleanName;
    } else {
      return cleanEmail;
    }
  }

  @override
  List<Object?> get props => [
    id,
    name,
    mobile,
    email,
    profileImage,
    expiryDate,
    isActive,
    address,
    location,
    createdAt,
    updatedAt,
    isDeleted,
    allowedRadius,
    qrKey,
  ];

  Map<String, dynamic> toJson() => _$SiteDataToJson(this);

  SiteData copyWith({
    String? name,
    String? mobile,
    String? email,
    String? profileImage,
    String? expiryDate,
    int? isActive,
    Address? address,
    Location? location,
    DateTime? createdAt,
    DateTime? updatedAt,
    int? isDeleted,
    String? id,
    double? allowedRadius,
    String? qrKey,
  }) {
    return SiteData(
      name: name ?? this.name,
      mobile: mobile ?? this.mobile,
      email: email ?? this.email,
      profileImage: profileImage ?? this.profileImage,
      expiryDate: expiryDate ?? this.expiryDate,
      isActive: isActive ?? this.isActive,
      address: address ?? this.address,
      location: location ?? this.location,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
      isDeleted: isDeleted ?? this.isDeleted,
      id: id ?? this.id,
      allowedRadius: allowedRadius ?? this.allowedRadius,
      qrKey: qrKey ?? this.qrKey,
    );
  }
}

@JsonSerializable()
final class RegenerateSiteQrData extends Equatable {
  const RegenerateSiteQrData({
    this.qrKey,
    this.siteId,
    this.generatedAt,
    this.generatedBy,
  });

  factory RegenerateSiteQrData.fromJson(Map<String, dynamic> json) => _$RegenerateSiteQrDataFromJson(json);

  final String? qrKey;
  final String? siteId;
  final String? generatedAt;
  final String? generatedBy;

  Map<String, dynamic> toJson() => _$RegenerateSiteQrDataToJson(this);

  @override
  List<Object?> get props => [qrKey, siteId, generatedAt, generatedBy];
}
