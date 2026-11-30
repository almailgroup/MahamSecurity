import 'package:json_annotation/json_annotation.dart';

part 'country_list_model.g.dart';

@JsonSerializable()
class CountryModel {
  @JsonKey(name: '_id')
  final String? id;
  final String? code;
  final String? name;
  final int? phonecode;
  final int? isActive;
  final double? shippingCharge;
  final int? deliveryDays;
  final String? nationality;

  CountryModel({
    this.id,
    this.code,
    this.name,
    this.phonecode,
    this.isActive,
    this.shippingCharge,
    this.deliveryDays,
    this.nationality,
  });

  factory CountryModel.fromJson(Map<String, dynamic> json) => _$CountryModelFromJson(json);

  Map<String, dynamic> toJson() => _$CountryModelToJson(this);

  CountryModel copyWith({
    String? id,
    String? code,
    String? name,
    int? phonecode,
    int? isActive,
    double? shippingCharge,
    int? deliveryDays,
    String? nationality,
  }) {
    return CountryModel(
      id: id ?? this.id,
      code: code ?? this.code,
      name: name ?? this.name,
      phonecode: phonecode ?? this.phonecode,
      isActive: isActive ?? this.isActive,
      shippingCharge: shippingCharge ?? this.shippingCharge,
      deliveryDays: deliveryDays ?? this.deliveryDays,
      nationality: nationality ?? this.nationality,
    );
  }
}
