import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'sos_alert.g.dart';

@JsonSerializable(includeIfNull: false)
class SosAlertRequest extends Equatable {
  final String? address;
  final String? street;
  final String? city;
  final String? state;
  final String? country;
  final String? zipcode;
  final String? countryId;
  final String? stateId;
  final String? cityId;
  final List<double>? coordinates;
  final String? message;

  const SosAlertRequest({
    this.address,
    this.street,
    this.city,
    this.state,
    this.country,
    this.zipcode,
    this.countryId,
    this.stateId,
    this.cityId,
    this.coordinates,
    this.message,
  });

  @override
  List<Object?> get props => [
    address,
    street,
    city,
    state,
    country,
    zipcode,
    countryId,
    stateId,
    cityId,
    coordinates,
    message,
  ];

  Map<String, dynamic> toJson() {
    final json = _$SosAlertRequestToJson(this);
    if (message != null && message!.isEmpty) {
      json.remove('message');
    }
    return json;
  }

  factory SosAlertRequest.fromJson(Map<String, dynamic> json) => _$SosAlertRequestFromJson(json);
}
