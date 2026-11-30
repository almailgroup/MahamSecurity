import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/utils/constants.dart';

part 'announcement_request.g.dart';

@JsonSerializable(includeIfNull: false)
class AnnouncementDocumentRequest extends Equatable {
  const AnnouncementDocumentRequest({required this.fileUrl, this.name, this.fileType, this.fileSize, this.thumbnail});

  factory AnnouncementDocumentRequest.fromJson(Map<String, dynamic> json) => _$AnnouncementDocumentRequestFromJson(json);

  final String fileUrl;
  final String? name;
  final String? fileType;
  final int? fileSize;
  final String? thumbnail;

  Map<String, dynamic> toJson() => _$AnnouncementDocumentRequestToJson(this);

  @override
  List<Object?> get props => [fileUrl, name, fileType, fileSize, thumbnail];
}

@JsonSerializable(includeIfNull: false)
class AnnouncementRequest extends Equatable {
  const AnnouncementRequest({
    this.announcementId,
    required this.title,
    required this.description,
    required this.targetType,
    this.roleCodes,
    this.document = const [],
  });

  factory AnnouncementRequest.fromJson(Map<String, dynamic> json) => _$AnnouncementRequestFromJson(json);

  @JsonKey(name: '_id')
  final String? announcementId;
  final Map<String, String> title;
  final Map<String, String> description;
  final int targetType;
  final List<String>? roleCodes;
  final List<AnnouncementDocumentRequest> document;

  Map<String, dynamic> toJson() => _$AnnouncementRequestToJson(this);

  @override
  List<Object?> get props => [announcementId, title, description, targetType, roleCodes, document];
}

/// Query params for `announcements/get-announcements`.
class AnnouncementListQueryParams extends Equatable {
  const AnnouncementListQueryParams({
    required this.page,
    this.limit = AppConstants.pageSize,
    required this.type,
    this.status,
    this.targetType,
    this.search,
  });

  final int page;
  final int limit;
  final String type;
  final int? status;
  final int? targetType;
  final String? search;

  Map<String, dynamic> toJson() {
    final map = <String, dynamic>{
      'page': page,
      'limit': limit,
      'type': type,
    };
    if (status != null) {
      map['status'] = status;
    }
    if (targetType != null) {
      map['userType'] = targetType;
    }
    if (search != null && search!.isNotEmpty) {
      map['search'] = search;
    }
    return map;
  }

  @override
  List<Object?> get props => [page, limit, type, status, targetType, search];
}
