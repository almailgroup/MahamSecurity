import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/services/network/response/policy_response.dart';

class PolicyTemplateResponse extends Equatable {
  const PolicyTemplateResponse({
    this.id,
    this.title,
    this.titleMap,
    this.description,
    this.descMap,
    this.targetType,
    this.roleCodes,
    this.status,
    this.createdAt,
  });

  final String? id;
  final String? title;
  final Map<String, String>? titleMap;
  final String? description;
  final Map<String, String>? descMap;
  final int? targetType;
  final List<String>? roleCodes;
  final int? status;
  final String? createdAt;

  factory PolicyTemplateResponse.fromJson(Map<String, dynamic> json) {
    return PolicyTemplateResponse(
      id: parsePolicyId(json['_id'] ?? json['id']),
      title: parsePolicyString(json['title']),
      titleMap: parsePolicyLangMap(json['title']),
      description: parsePolicyString(json['description']),
      descMap: parsePolicyLangMap(json['description']),
      targetType: json['targetType'] is int ? json['targetType'] as int : int.tryParse(json['targetType']?.toString() ?? ''),
      roleCodes: (json['roleCodes'] as List<dynamic>?)?.map((e) => e.toString()).toList(),
      status: json['status'] is int ? json['status'] as int : int.tryParse(json['status']?.toString() ?? ''),
      createdAt: json['createdAt']?.toString(),
    );
  }

  String getLocalizedTitle([String? languageCode]) {
    return resolveLang(titleMap, (languageCode ?? 'en').toUpperCase(), fallback: title ?? '');
  }

  Map<String, dynamic> toJson() => {
        '_id': id,
        'title': titleMap ?? title,
        'description': descMap ?? description,
        'targetType': targetType,
        'roleCodes': roleCodes,
        'status': status,
        'createdAt': createdAt,
      };

  @override
  List<Object?> get props => [id, title, titleMap, description, descMap, targetType, roleCodes, status, createdAt];
}
