import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/core.dart';

part 'visitor_model.g.dart';

@JsonSerializable()
final class VisitorData extends BaseEntity {
  const VisitorData({
    required super.id,
    required this.fullName,
    required this.mobileNumber,
    required this.purposeOfVisit,
    required this.dateTime,
    required this.vehicleType,
    required this.vehicleNumber,
    required this.createdAt,
    required this.updatedAt,
  });

  factory VisitorData.fromJson(Map<String, dynamic> json) => _$VisitorDataFromJson(json);

  final String fullName;
  final String mobileNumber;
  final String purposeOfVisit;
  final DateTime dateTime;
  final String vehicleType;
  final String vehicleNumber;

  @createdAtField
  final DateTime createdAt;

  @updatedAtField
  final DateTime updatedAt;

  @override
  List<Object?> get props => [
    id,
    fullName,
    mobileNumber,
    purposeOfVisit,
    dateTime,
    vehicleType,
    vehicleNumber,
    createdAt,
    updatedAt,
  ];

  Map<String, dynamic> toJson() => _$VisitorDataToJson(this);
}
