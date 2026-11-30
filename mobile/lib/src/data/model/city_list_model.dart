import 'package:json_annotation/json_annotation.dart';

part 'city_list_model.g.dart';

@JsonSerializable()
class CityModel {
  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? stateCode;
  final String? countryCode;
  final double? latitude;
  final double? longitude;
  final int? flag;

  CityModel({
    this.id,
    this.name,
    this.stateCode,
    this.countryCode,
    this.latitude,
    this.longitude,
    this.flag,
  });

  CityModel copyWith({
    String? id,
    String? name,
    String? stateCode,
    String? countryCode,
    double? latitude,
    double? longitude,
    int? flag,
  }) =>
      CityModel(
        id: id ?? this.id,
        name: name ?? this.name,
        stateCode: stateCode ?? this.stateCode,
        countryCode: countryCode ?? this.countryCode,
        latitude: latitude ?? this.latitude,
        longitude: longitude ?? this.longitude,
        flag: flag ?? this.flag,
      );

  factory CityModel.fromJson(Map<String, dynamic> json) => _$CityModelFromJson(json);

  Map<String, dynamic> toJson() => _$CityModelToJson(this);
}
