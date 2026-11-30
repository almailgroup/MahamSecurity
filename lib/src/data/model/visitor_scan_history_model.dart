import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/base/base_entity.dart';

part 'visitor_scan_history_model.g.dart';


@JsonSerializable()
final class VisitorScanHistoryData extends BaseEntity {
  const VisitorScanHistoryData({
    required super.id,
    this.visitor,
    this.location,
    this.scanTime,
    this.scannedBy,
  });

  factory VisitorScanHistoryData.fromJson(Map<String, dynamic> json) =>
      _$VisitorScanHistoryDataFromJson(json);

  /// The visitor id string (raw field name is "visitor")
  @JsonKey(name: 'visitor')
  final String? visitor;

  final String? location;

  /// Mapped from "createdAt"
  @JsonKey(name: 'createdAt')
  final DateTime? scanTime;

  @JsonKey(name: 'scannedBy')
  final ScannedByUser? scannedBy;

  @override
  List<Object?> get props => [id, visitor, location, scanTime, scannedBy];

  Map<String, dynamic> toJson() => _$VisitorScanHistoryDataToJson(this);

  VisitorScanHistoryData copyWith({
    String? id,
    String? visitor,
    String? location,
    DateTime? scanTime,
    ScannedByUser? scannedBy,
  }) {
    return VisitorScanHistoryData(
      id: id ?? this.id,
      visitor: visitor ?? this.visitor,
      location: location ?? this.location,
      scanTime: scanTime ?? this.scanTime,
      scannedBy: scannedBy ?? this.scannedBy,
    );
  }
}

@JsonSerializable()
class ScannedByUser {
  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final int? userType;

  factory ScannedByUser.fromJson(Map<String, dynamic> json) =>
      _$ScannedByUserFromJson(json);

  ScannedByUser({this.id, this.name, this.userType});

  List<Object?> get props => [id, name, userType];

  Map<String, dynamic> toJson() => _$ScannedByUserToJson(this);

  ScannedByUser copyWith({String? id, String? name, int? userType}) {
    return ScannedByUser(
      id: id ?? this.id,
      name: name ?? this.name,
      userType: userType ?? this.userType,
    );
  }
}
