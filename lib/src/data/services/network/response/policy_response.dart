import 'package:equatable/equatable.dart';




String? parsePolicyId(dynamic val) {
  if (val == null) return null;
  if (val is String) return val;
  if (val is Map) return val['_id']?.toString() ?? val['id']?.toString() ?? val.toString();
  return val.toString();
}


String? parsePolicyString(dynamic val) {
  if (val == null) return null;
  if (val is String) return val.trim();
  if (val is Map) {
    final en = val['en']?.toString() ?? val['EN']?.toString();
    if (en != null && en.isNotEmpty) return en;
    final hi = val['hi']?.toString() ?? val['HI']?.toString();
    if (hi != null && hi.isNotEmpty) return hi;
    if (val.values.isNotEmpty) return val.values.first.toString();
  }
  return val.toString();
}


Map<String, String>? parsePolicyLangMap(dynamic val) {
  if (val is! Map) return null;
  return {
    for (final entry in val.entries)
      if (entry.value != null) entry.key.toString().toUpperCase(): entry.value.toString(),
  };
}


String resolveLang(Map<String, String>? map, String lang, {String fallback = ''}) {
  if (map == null || map.isEmpty) return fallback;
  final v = map[lang]?.trim();
  if (v != null && v.isNotEmpty) return v;
  final en = map['EN']?.trim();
  if (en != null && en.isNotEmpty) return en;
  for (final val in map.values) {
    final t = val.trim();
    if (t.isNotEmpty) return t;
  }
  return fallback;
}

// ---------------------------------------------------------------------------

class PolicyResponse extends Equatable {
  const PolicyResponse({
    this.id,
    this.title,
    this.titleMap,
    this.description,
    this.descMap,
    this.targetType,
    this.roleCodes,
    this.status,
    this.policyTemplate,
    this.templateMap,
    this.company,
    this.document,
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
  final String? policyTemplate;
  final Map<String, String>? templateMap;
  final String? company;
  final List<dynamic>? document;
  final String? createdAt;

  factory PolicyResponse.fromJson(Map<String, dynamic> json) {
    return PolicyResponse(
      id: parsePolicyId(json['_id'] ?? json['id']),
      title: parsePolicyString(json['title']),
      titleMap: parsePolicyLangMap(json['title']),
      description: parsePolicyString(json['description']),
      descMap: parsePolicyLangMap(json['description']),
      targetType: _parseInt(json['targetType']),
      roleCodes: (json['roleCodes'] as List<dynamic>?)?.map((e) => e.toString()).toList(),
      status: _parseInt(json['status']),
      policyTemplate: _parseTemplateTitleOrId(json['policyTemplate']),
      templateMap: _parseTemplateMap(json['policyTemplate']),
      company: parsePolicyId(json['company']),
      document: json['document'] as List<dynamic>?,
      createdAt: json['createdAt']?.toString(),
    );
  }

  // ── Localisation helpers ────────────────────────────────────────────────

  /// Returns title localised for [languageCode] ('en', 'hi', 'ar', 'ur').
  String getLocalizedTitle([String? languageCode]) {
    return resolveLang(titleMap, (languageCode ?? 'en').toUpperCase(), fallback: title ?? '');
  }

  /// Returns description localised for [languageCode].
  String getLocalizedDescription([String? languageCode]) {
    return resolveLang(descMap, (languageCode ?? 'en').toUpperCase(), fallback: description ?? '');
  }

  /// Returns policy-template title localised for [languageCode].
  String getLocalizedTemplate([String? languageCode]) {
    return resolveLang(templateMap, (languageCode ?? 'en').toUpperCase(), fallback: policyTemplate ?? '');
  }

  // ── Private parsers ─────────────────────────────────────────────────────

  static int? _parseInt(dynamic val) {
    if (val is int) return val;
    return int.tryParse(val?.toString() ?? '');
  }

  static String? _parseTemplateTitleOrId(dynamic val) {
    if (val == null) return null;
    if (val is Map) {
      final title = parsePolicyString(val['title']) ?? parsePolicyString(val['name']);
      if (title != null && title.isNotEmpty) return title;
      return parsePolicyId(val['_id'] ?? val['id']);
    }
    return parsePolicyString(val);
  }

  static Map<String, String>? _parseTemplateMap(dynamic val) {
    if (val is! Map) return null;
    return parsePolicyLangMap(val['title'] ?? val);
  }

  // ── copyWith / toJson / props ───────────────────────────────────────────

  PolicyResponse copyWith({
    String? id,
    String? title,
    Map<String, String>? titleMap,
    String? description,
    Map<String, String>? descMap,
    int? targetType,
    List<String>? roleCodes,
    int? status,
    String? policyTemplate,
    Map<String, String>? templateMap,
    String? company,
    List<dynamic>? document,
    String? createdAt,
  }) {
    return PolicyResponse(
      id: id ?? this.id,
      title: title ?? this.title,
      titleMap: titleMap ?? this.titleMap,
      description: description ?? this.description,
      descMap: descMap ?? this.descMap,
      targetType: targetType ?? this.targetType,
      roleCodes: roleCodes ?? this.roleCodes,
      status: status ?? this.status,
      policyTemplate: policyTemplate ?? this.policyTemplate,
      templateMap: templateMap ?? this.templateMap,
      company: company ?? this.company,
      document: document ?? this.document,
      createdAt: createdAt ?? this.createdAt,
    );
  }

  Map<String, dynamic> toJson() => {
        '_id': id,
        'title': titleMap ?? title,
        'description': descMap ?? description,
        'targetType': targetType,
        'roleCodes': roleCodes,
        'status': status,
        'policyTemplate': policyTemplate,
        'company': company,
        'document': document,
        'createdAt': createdAt,
      };

  @override
  List<Object?> get props => [
        id, title, titleMap, description, descMap,
        targetType, roleCodes, status, policyTemplate,
        templateMap, company, document, createdAt,
      ];
}
