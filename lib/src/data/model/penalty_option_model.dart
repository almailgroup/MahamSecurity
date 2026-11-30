import 'package:equatable/equatable.dart';

class PenaltyOptionModel extends Equatable {
  const PenaltyOptionModel({
    required this.id,
    this.title,
    this.name,
    this.amount,
    this.isActive,
    this.isDefault = false,
  });

  final String id;
  final Map<String, String>? title;
  final String? name;
  final num? amount;
  final int? isActive;
  final bool isDefault;

  bool get isActiveStatus => isActive == 1;

  /// System default "Others" cannot be edited, deleted, or status-toggled.
  bool get isLocked {
    if (isDefault) return true;
    const othersTitles = {'others', 'अन्य', 'أخرى', 'دیگر'};
    final names = <String>[
      ?name,
      ...?title?.values,
    ];
    return names.any((value) {
      final trimmed = value.trim();
      if (trimmed.isEmpty) return false;
      return othersTitles.contains(trimmed) || othersTitles.contains(trimmed.toLowerCase());
    });
  }

  String localizedName(String languageCode) {
    final map = title;
    if (map == null || map.isEmpty) return name?.trim().isNotEmpty == true ? name!.trim() : '—';
    final direct = map[languageCode] ?? map[languageCode.toLowerCase()] ?? map[languageCode.toUpperCase()];
    if (direct != null && direct.trim().isNotEmpty) return direct.trim();
    final en = map['en'] ?? map['EN'];
    if (en != null && en.trim().isNotEmpty) return en.trim();
    for (final value in map.values) {
      if (value.trim().isNotEmpty) return value.trim();
    }
    return name?.trim().isNotEmpty == true ? name!.trim() : '—';
  }

  String titleFor(String languageCode) {
    final map = title;
    if (map == null) return '';
    return (map[languageCode] ?? map[languageCode.toLowerCase()] ?? map[languageCode.toUpperCase()] ?? '').trim();
  }

  String get formattedAmount {
    if (amount == null) return '—';
    return amount!.toStringAsFixed(2);
  }

  String dropdownLabel(String languageCode) {
    final name = localizedName(languageCode);
    if (amount == null) return name;
    return '$name ($formattedAmount)';
  }

  factory PenaltyOptionModel.fromJson(Map<String, dynamic> json) {
    Map<String, String>? titleMap;
    final rawTitle = json['title'];
    if (rawTitle is Map) {
      titleMap = {
        for (final entry in rawTitle.entries)
          if (entry.value != null) entry.key.toString().toLowerCase(): entry.value.toString(),
      };
    }

    final defaultValue = json['isDefault'] ?? json['is_default'];
    return PenaltyOptionModel(
      id: (json['_id'] ?? json['id'] ?? '').toString(),
      title: titleMap,
      name: json['name'] as String?,
      amount: json['amount'] as num?,
      isActive: json['isActive'] as int?,
      isDefault: defaultValue == true || defaultValue == 1 || defaultValue == '1' || defaultValue == 'true',
    );
  }

  Map<String, dynamic> toJson() {
    return {
      '_id': id,
      if (title != null) 'title': title,
      if (name != null) 'name': name,
      'amount': amount,
      if (isActive != null) 'isActive': isActive,
      'isDefault': isDefault,
    };
  }

  PenaltyOptionModel copyWith({
    String? id,
    Map<String, String>? title,
    String? name,
    num? amount,
    int? isActive,
    bool? isDefault,
  }) {
    return PenaltyOptionModel(
      id: id ?? this.id,
      title: title ?? this.title,
      name: name ?? this.name,
      amount: amount ?? this.amount,
      isActive: isActive ?? this.isActive,
      isDefault: isDefault ?? this.isDefault,
    );
  }

  @override
  List<Object?> get props => [id, title, name, amount, isActive, isDefault];
}

class CreatePenaltyOptionRequest extends Equatable {
  const CreatePenaltyOptionRequest({required this.title, this.amount, this.id});

  final Map<String, String> title;
  final num? amount;
  final String? id;

  Map<String, dynamic> toJson() {
    return {
      if (id != null && id!.isNotEmpty) '_id': id,
      'title': title,
      'amount': amount,
    };
  }

  @override
  List<Object?> get props => [title, amount, id];
}
