import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'guard.g.dart';

@JsonSerializable(includeIfNull: false)
class VisitorRequest extends Equatable {
  const VisitorRequest({
    this.site,
    this.visitorId,
    this.name,
    required this.mobile,
    this.checkIn,
    this.checkOut,
    required this.vehicleNo,
    required this.purpose,
    this.notes,
  });

  final String? site;
  final String? visitorId;
  final String? name;
  final String? mobile;
  final String? checkIn;
  final String? checkOut;
  final String? vehicleNo;
  final int? purpose;
  final String? notes;

  @override
  @override
  List<Object?> get props => [site, name, mobile, checkIn, checkOut, vehicleNo, purpose, notes, visitorId];

  factory VisitorRequest.fromJson(Map<String, dynamic> json) => _$VisitorRequestFromJson(json);

  Map<String, dynamic> toJson() => _$VisitorRequestToJson(this);
}

@JsonSerializable()
class DeleteVisitorRequest extends Equatable {
  const DeleteVisitorRequest({required this.visitorId});

  factory DeleteVisitorRequest.fromJson(Map<String, dynamic> json) => _$DeleteVisitorRequestFromJson(json);

  final String visitorId;

  @override
  List<Object?> get props => [visitorId];

  Map<String, dynamic> toJson() => _$DeleteVisitorRequestToJson(this);
}
