import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'menu_item_model.g.dart';

@JsonSerializable()
class MenuItemData extends Equatable {
  final String title;
  final String icon;

  const MenuItemData({required this.title, required this.icon});

  factory MenuItemData.fromJson(Map<String, dynamic> json) => _$MenuItemDataFromJson(json);

  Map<String, dynamic> toJson() => _$MenuItemDataToJson(this);

  @override
  List<Object?> get props => [title, icon];
}
