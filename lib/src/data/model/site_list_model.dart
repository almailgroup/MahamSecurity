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
  });

  factory SiteData.fromJson(Map<String, dynamic> json) => _$SiteDataFromJson(json);

  final String? name;
  final String? mobile;
  final String? email;
  final String? profileImage;
  final String? expiryDate;
  final int? isActive;
  final AddressModel? address;
  final DateTime? createdAt;
  final DateTime? updatedAt;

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
  ];

  Map<String, dynamic> toJson() => _$SiteDataToJson(this);
}
