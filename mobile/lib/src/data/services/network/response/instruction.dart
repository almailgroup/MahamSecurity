import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/base/base_entity.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';

part 'instruction.g.dart';

@JsonSerializable()
base class InstructionResponse extends BaseEntity {
  const InstructionResponse({required super.id, this.company, this.title, this.description, this.site});

  final String? company;
  final String? title;
  final String? description;
  final SiteInfo? site;

  @override
  List<Object?> get props => [id, company, title, description, site];

  Map<String, dynamic> toJson() => _$InstructionResponseToJson(this);

  factory InstructionResponse.fromJson(Map<String, dynamic> json) => _$InstructionResponseFromJson(json);
}

@JsonSerializable()
base class SiteInfo extends BaseEntity {
  SiteInfo({required super.id, this.name, this.email, this.mobile, this.address, this.isDeleted, this.isActive});

  final String? name;
  final String? email;
  final String? mobile;
  final Address? address;
  final int? isDeleted;
  final int? isActive;

  @override
  List<Object?> get props => [id, name, email, mobile, address, isDeleted, isActive];

  Map<String, dynamic> toJson() => _$SiteInfoToJson(this);

  factory SiteInfo.fromJson(Map<String, dynamic> json) => _$SiteInfoFromJson(json);
}
