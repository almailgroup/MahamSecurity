import 'package:equatable/equatable.dart';

class IncidentTypeModel extends Equatable {
  const IncidentTypeModel({required this.id, this.title, this.isActive});

  final String id;
  final Map<String, String>? title;
  final int? isActive;

  String localizedName([String languageCode = 'en']) {
    final map = title;
    if (map == null || map.isEmpty) return id;
    final direct = map[languageCode] ?? map[languageCode.toLowerCase()] ?? map[languageCode.toUpperCase()];
    if (direct != null && direct.trim().isNotEmpty) return direct.trim();
    final en = map['en'] ?? map['EN'];
    if (en != null && en.trim().isNotEmpty) return en.trim();
    for (final value in map.values) {
      if (value.trim().isNotEmpty) return value.trim();
    }
    return id;
  }

  String get displayTitle => localizedName();

  static Map<String, String>? _titleFromJson(dynamic rawTitle) {
    if (rawTitle is Map) {
      return {
        for (final entry in rawTitle.entries)
          if (entry.value != null) entry.key.toString().toLowerCase(): entry.value.toString(),
      };
    }
    if (rawTitle is String && rawTitle.trim().isNotEmpty) {
      return {'en': rawTitle.trim()};
    }
    return null;
  }

  factory IncidentTypeModel.fromJson(Map<String, dynamic> json) {
    return IncidentTypeModel(
      id: (json['_id'] ?? json['id'] ?? '').toString(),
      title: _titleFromJson(json['title']),
      isActive: json['isActive'] as int?,
    );
  }

  static IncidentTypeModel? fromJsonAny(dynamic value) {
    if (value == null) return null;
    if (value is String) {
      final id = value.trim();
      if (id.isEmpty) return null;
      return IncidentTypeModel(id: id);
    }
    if (value is Map) {
      final model = IncidentTypeModel.fromJson(Map<String, dynamic>.from(value));
      if (model.id.isEmpty) return null;
      return model;
    }
    return null;
  }

  static String? toJsonAny(IncidentTypeModel? value) {
    final id = value?.id.trim();
    if (id == null || id.isEmpty) return null;
    return id;
  }

  Map<String, dynamic> toJson() {
    return {'_id': id, if (title != null) 'title': title, if (isActive != null) 'isActive': isActive};
  }

  @override
  List<Object?> get props => [id];
}
