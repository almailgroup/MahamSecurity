import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/notification_model.dart';

part 'sos_history_response.g.dart';

@JsonSerializable(includeIfNull: true)
class SosHistoryResponse {
  @JsonKey(name: '_id')
  final String? id;
  final String? userId;
  final String? companyId;
  final String? siteId;
  final String? alertType;
  final DateTime? alertTime;
  final String? message;
  final Address? address;
  final Location? location;
  final List<AlertResponse>? responses;
  final int? isDeleted;
  final DateTime? createdAt;
  final Sender? sender;

  SosHistoryResponse({
    this.id,
    this.userId,
    this.companyId,
    this.siteId,
    this.alertType,
    this.alertTime,
    this.message,
    this.address,
    this.location,
    this.responses,
    this.isDeleted,
    this.createdAt,
    this.sender,
  });

  factory SosHistoryResponse.fromJson(Map<String, dynamic> json) => _$SosHistoryResponseFromJson(json);

  Map<String, dynamic> toJson() => _$SosHistoryResponseToJson(this);
}

@JsonSerializable(includeIfNull: true)
class AlertResponse {
  final String? userId;
  final String? message;
  final DateTime? createdAt;
  @JsonKey(name: '_id')
  final String? id;
  final Sender? user;

  AlertResponse({this.userId, this.message, this.createdAt, this.id, this.user});

  factory AlertResponse.fromJson(Map<String, dynamic> json) => _$AlertResponseFromJson(json);

  Map<String, dynamic> toJson() => _$AlertResponseToJson(this);
}
