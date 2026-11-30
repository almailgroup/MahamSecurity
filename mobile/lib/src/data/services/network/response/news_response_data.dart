import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/data.dart';

part 'news_response_data.g.dart';

@JsonSerializable()
final class NewsData extends Equatable {
  const NewsData({
    this.id,
    this.title = const {},
    this.description = const {},
    this.targetType,
    this.roleCodes = const [],
    this.document = const [],
    this.status = 1,
    this.createdAt,
    this.updatedAt,
    this.createdBy,
  });

  @JsonKey(name: '_id')
  final String? id;
  final Map<String, String> title;
  final Map<String, String> description;
  final int? targetType;
  final List<String> roleCodes;
  final List<DocumentResponseModel> document;
  final int? status;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final UserData? createdBy;

  String resolvedTitle(String languageCode) {
    final key = languageCode.trim();
    final lower = key.toLowerCase();
    final upper = key.toUpperCase();
    if (title.containsKey(key) && title[key]!.trim().isNotEmpty) return title[key]!.trim();
    if (title.containsKey(lower) && title[lower]!.trim().isNotEmpty) return title[lower]!.trim();
    if (title.containsKey(upper) && title[upper]!.trim().isNotEmpty) return title[upper]!.trim();
    if (title.containsKey('en') && title['en']!.trim().isNotEmpty) return title['en']!.trim();
    if (title.containsKey('EN') && title['EN']!.trim().isNotEmpty) return title['EN']!.trim();
    for (final v in title.values) {
      if (v.trim().isNotEmpty) return v.trim();
    }
    return '';
  }

  String resolvedDescription(String languageCode) {
    final key = languageCode.trim();
    final lower = key.toLowerCase();
    final upper = key.toUpperCase();
    if (description.containsKey(key) && description[key]!.trim().isNotEmpty) return description[key]!.trim();
    if (description.containsKey(lower) && description[lower]!.trim().isNotEmpty) return description[lower]!.trim();
    if (description.containsKey(upper) && description[upper]!.trim().isNotEmpty) return description[upper]!.trim();
    if (description.containsKey('en') && description['en']!.trim().isNotEmpty) return description['en']!.trim();
    if (description.containsKey('EN') && description['EN']!.trim().isNotEmpty) return description['EN']!.trim();
    for (final v in description.values) {
      if (v.trim().isNotEmpty) return v.trim();
    }
    return '';
  }

  NewsData copyWith({int? status}) {
    return NewsData(
      id: id,
      title: title,
      description: description,
      targetType: targetType,
      roleCodes: roleCodes,
      document: document,
      status: status ?? this.status,
      createdAt: createdAt,
      createdBy: createdBy,
    );
  }

  @override
  List<Object?> get props => [
    id,
    title,
    description,
    targetType,
    roleCodes,
    document,
    status,
    createdAt,
    updatedAt,
    createdBy,
  ];

  factory NewsData.fromJson(Map<String, dynamic> json) => _$NewsDataFromJson(json);
}
