import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/base/base_entity.dart';
import 'package:security_saas/src/data/model/penalty_option_model.dart';
import 'package:security_saas/src/data/services/network/response/auth.dart';

part 'penalty_model.g.dart';

PenaltySiteRef? _penaltySiteRef(dynamic value) {
  if (value is Map<String, dynamic>) return PenaltySiteRef.fromJson(value);
  if (value is Map) return PenaltySiteRef.fromJson(Map<String, dynamic>.from(value));
  return null;
}

@JsonSerializable(includeIfNull: false)
class PenaltyGuardRef {
  const PenaltyGuardRef({
    this.id,
    this.name,
    this.mobile,
    this.email,
    this.profileImage,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? mobile;
  final String? email;
  final String? profileImage;

  factory PenaltyGuardRef.fromJson(Map<String, dynamic> json) => _$PenaltyGuardRefFromJson(json);

  Map<String, dynamic> toJson() => _$PenaltyGuardRefToJson(this);
}

@JsonSerializable(includeIfNull: false)
class PenaltySiteRef {
  const PenaltySiteRef({this.id, this.name, this.email});

  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;

  factory PenaltySiteRef.fromJson(Map<String, dynamic> json) => _$PenaltySiteRefFromJson(json);

  Map<String, dynamic> toJson() => _$PenaltySiteRefToJson(this);
}

@JsonSerializable(includeIfNull: false)
class PenaltyUserRef {
  const PenaltyUserRef({this.id, this.name});

  @JsonKey(name: '_id')
  final String? id;
  final String? name;

  factory PenaltyUserRef.fromJson(Map<String, dynamic> json) => _$PenaltyUserRefFromJson(json);

  Map<String, dynamic> toJson() => _$PenaltyUserRefToJson(this);
}

@JsonSerializable(includeIfNull: false)
base class PenaltyModel extends BaseEntity {
  const PenaltyModel({
    required super.id,
    this.guard,
    this.guardName,
    this.site,
    this.siteName,
    this.companyName,
    this.createdBy,
    this.createdByName,
    this.actionBy,
    this.actionByName,
    this.actionAt,
    this.sitePenaltyAmount,
    this.companyPenaltyAmount,
    this.status,
    this.comments,
    this.penaltyOption,
    this.rejectReason,
    this.revokeReason,
    this.isDayFinalAttendanceAction,
    this.hasPreviousDayFinalAction,
    this.previousDayFinalActionLabel,
    this.previousDayFinalRejectionActionType,
    this.previousDayFinalPenaltyAmount,
    this.createdAt,
    this.date,
    this.latitude,
    this.longitude,
    this.attachments,
  });

  @JsonKey(name: 'guardId')
  final PenaltyGuardRef? guard;
  final String? guardName;
  @JsonKey(name: 'siteManagementId')
  final PenaltySiteRef? site;
  final String? siteName;
  final String? companyName;
  final PenaltyUserRef? createdBy;
  final String? createdByName;
  final PenaltyUserRef? actionBy;
  final String? actionByName;
  final DateTime? actionAt;
  final num? sitePenaltyAmount;
  final num? companyPenaltyAmount;
  final int? status;
  final String? comments;

  /// API sends the populated option as `penaltyOptionId`. `penaltyOption` is kept as a fallback.
  @JsonKey(readValue: _readPenaltyOption)
  final PenaltyOptionModel? penaltyOption;
  final String? rejectReason;
  final String? revokeReason;

  /// True when this approved penalty is the day-final attendance action.
  /// Revoking it requires choosing approve vs keep the previous attendance action.
  final bool? isDayFinalAttendanceAction;

  /// Present on day-final rows. Revoke offers "keep previous" only when this is true.
  final bool? hasPreviousDayFinalAction;
  final String? previousDayFinalActionLabel;
  final int? previousDayFinalRejectionActionType;
  final num? previousDayFinalPenaltyAmount;
  final DateTime? createdAt;
  final DateTime? date;

  /// GeoJSON stores `[longitude, latitude]` on `location.coordinates`.
  @JsonKey(readValue: _readLatitude)
  final double? latitude;
  @JsonKey(readValue: _readLongitude)
  final double? longitude;
  final List<UploadFileResponse>? attachments;

  num? get penaltyAmount => sitePenaltyAmount;

  String get displayGuardName => guardName ?? guard?.name ?? '—';

  String get displaySiteName => siteName ?? site?.name ?? '—';

  String get displayCreatedBy => createdByName ?? createdBy?.name ?? '—';

  bool get isPending => status == null || status == 1;

  bool get isApproved => status == 2;

  bool get isRejected => status == 3;

  bool get isRevoked => status == 4;

  /// Status and revoke fields must participate in equality so a list row
  /// rebuilds after approve, reject, or revoke.
  @override
  List<Object?> get props => [
        id,
        status,
        sitePenaltyAmount,
        companyPenaltyAmount,
        comments,
        rejectReason,
        revokeReason,
        actionByName,
        actionAt,
        isDayFinalAttendanceAction,
        hasPreviousDayFinalAction,
        previousDayFinalActionLabel,
        previousDayFinalRejectionActionType,
        previousDayFinalPenaltyAmount,
      ];

  factory PenaltyModel.fromJson(Map<String, dynamic> json) => _$PenaltyModelFromJson(json);

  Map<String, dynamic> toJson() => _$PenaltyModelToJson(this);
}

/// Prefer an already-shaped option object, then the populated `penaltyOptionId`.
Object? _readPenaltyOption(Map<dynamic, dynamic> json, String key) {
  final direct = json[key];
  if (direct is Map) return Map<String, dynamic>.from(direct);
  final populated = json['penaltyOptionId'];
  if (populated is Map) return Map<String, dynamic>.from(populated);
  return null;
}

/// Latitude is `location.coordinates[1]`. A top-level `latitude` still wins when present.
Object? _readLatitude(Map<dynamic, dynamic> json, String key) {
  final direct = json[key];
  if (direct != null) return direct;
  return _readGeoCoordinate(json, 1);
}

/// Longitude is `location.coordinates[0]`. A top-level `longitude` still wins when present.
Object? _readLongitude(Map<dynamic, dynamic> json, String key) {
  final direct = json[key];
  if (direct != null) return direct;
  return _readGeoCoordinate(json, 0);
}

Object? _readGeoCoordinate(Map<dynamic, dynamic> json, int index) {
  final location = json['location'];
  if (location is! Map) return null;
  final coordinates = location['coordinates'];
  if (coordinates is! List || coordinates.length <= index) return null;
  final value = coordinates[index];
  if (value is num) return value;
  if (value is String) return num.tryParse(value);
  return null;
}
