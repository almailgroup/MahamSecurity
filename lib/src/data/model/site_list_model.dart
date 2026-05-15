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
    this.createdAt,
    this.updatedAt,
    this.isDeleted,
    this.allowedRadius,
  });

  factory SiteData.fromJson(Map<String, dynamic> json) => _$SiteDataFromJson(json);

  final String? name;
  final String? mobile;
  final String? email;
  final String? profileImage;
  final String? expiryDate;
  final int? isActive;
  final Address? address;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final int? isDeleted;
  final double? allowedRadius;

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
    createdAt,
    updatedAt,
    isDeleted,
    allowedRadius,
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
    DateTime? createdAt,
    DateTime? updatedAt,
    int? isDeleted,
    String? id,
    double? allowedRadius,
  }) {
    return SiteData(
      name: name ?? this.name,
      mobile: mobile ?? this.mobile,
      email: email ?? this.email,
      profileImage: profileImage ?? this.profileImage,
      expiryDate: expiryDate ?? this.expiryDate,
      isActive: isActive ?? this.isActive,
      address: address ?? this.address,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
      isDeleted: isDeleted ?? this.isDeleted,
      id: id ?? this.id,
      allowedRadius: allowedRadius ?? this.allowedRadius,
    );
  }
}
