import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/utils/constants.dart';

part 'news_request.g.dart';

/// A document/attachment uploaded along with a news & announcement item.
@JsonSerializable(includeIfNull: false)
class NewsDocumentRequest extends Equatable {
  const NewsDocumentRequest({required this.fileUrl, this.name, this.fileType, this.fileSize, this.thumbnail});

  factory NewsDocumentRequest.fromJson(Map<String, dynamic> json) => _$NewsDocumentRequestFromJson(json);

  final String fileUrl;
  final String? name;
  final String? fileType;
  final int? fileSize;
  final String? thumbnail;

  Map<String, dynamic> toJson() => _$NewsDocumentRequestToJson(this);

  @override
  List<Object?> get props => [fileUrl, name, fileType, fileSize, thumbnail];
}

@JsonSerializable(includeIfNull: false)
class NewsRequest extends Equatable {
  const NewsRequest({
    this.newsId,
    required this.title,
    required this.description,
    required this.targetType,
    this.roleCodes,
    this.document = const [],
  });

  factory NewsRequest.fromJson(Map<String, dynamic> json) => _$NewsRequestFromJson(json);

  @JsonKey(name: '_id')
  final String? newsId;
  final Map<String, String> title;
  final Map<String, String> description;
  final int targetType;
  final List<String>? roleCodes;
  final List<NewsDocumentRequest> document;

  Map<String, dynamic> toJson() => _$NewsRequestToJson(this);

  @override
  List<Object?> get props => [newsId, title, description, targetType, roleCodes, document];
}

/// Query params for `news/get-news`.
class NewsListQueryParams extends Equatable {
  const NewsListQueryParams({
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
