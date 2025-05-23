import 'package:json_annotation/json_annotation.dart';

part 'state_list_model.g.dart';

@JsonSerializable()
class StateModel {
  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final int? isActive;

  StateModel({
    this.id,
    this.name,
    this.isActive,
  });

  StateModel copyWith({
    String? id,
    String? name,
    int? isActive,
  }) =>
      StateModel(
        id: id ?? this.id,
        name: name ?? this.name,
        isActive: isActive ?? this.isActive,
      );

  factory StateModel.fromJson(Map<String, dynamic> json) => _$StateModelFromJson(json);

  Map<String, dynamic> toJson() => _$StateModelToJson(this);
}
