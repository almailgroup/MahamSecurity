import 'package:equatable/equatable.dart';

class AssetCategoryModel extends Equatable {
  const AssetCategoryModel({
    required this.id,
    this.title,
    this.isActive,
  });

  final String id;
  final String? title;
  final int? isActive;

  bool get isActiveStatus => isActive == 1;

  String get displayTitle {
    final value = title?.trim() ?? '';
    return value.isEmpty ? '—' : value;
  }

  factory AssetCategoryModel.fromJson(Map<String, dynamic> json) {
    return AssetCategoryModel(
      id: (json['_id'] ?? json['id'] ?? '').toString(),
      title: json['title'] as String?,
      isActive: json['isActive'] as int?,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      '_id': id,
      if (title != null) 'title': title,
      if (isActive != null) 'isActive': isActive,
    };
  }

  AssetCategoryModel copyWith({
    String? id,
    String? title,
    int? isActive,
  }) {
    return AssetCategoryModel(
      id: id ?? this.id,
      title: title ?? this.title,
      isActive: isActive ?? this.isActive,
    );
  }

  @override
  List<Object?> get props => [id, title, isActive];
}
