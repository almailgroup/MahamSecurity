import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';

part 'shifting_model.g.dart';

@JsonSerializable()
final class ShiftingModel extends BaseEntity {
  const ShiftingModel({
    required super.id,
    this.shiftName,
    this.startTime,
    this.endTime,
    this.isActive,
    this.site,
    this.createdAt,
    this.updatedAt,
  });

  factory ShiftingModel.fromJson(Map<String, dynamic> json) => _$ShiftingModelFromJson(json);

  final String? shiftName;
  final String? startTime;
  final String? endTime;
  final int? isActive;
  final SiteData? site;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  @override
  List<Object?> get props => [
    id,
    shiftName,
    startTime,
    endTime,

    isActive,
    site,
    createdAt,
    updatedAt,
  ];

  Map<String, dynamic> toJson() => _$ShiftingModelToJson(this);

  ShiftingModel copyWith({
    String? shiftName,
    String? startTime,
    String? endTime,
    String? profileImage,
    String? expiryDate,
    int? isActive,
    SiteData? site,
    DateTime? createdAt,
    DateTime? updatedAt,
    String? id,
  }) {
    return ShiftingModel(
      shiftName: shiftName ?? this.shiftName,
      startTime: startTime ?? this.startTime,
      endTime: endTime ?? this.endTime,
      isActive: isActive ?? this.isActive,
      site: site ?? this.site,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
      id: id ?? this.id,
    );
  }
}
