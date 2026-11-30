import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'incident_report_location.g.dart';

@JsonSerializable()
class IncidentReportLocation extends Equatable {
  const IncidentReportLocation({this.type, this.coordinates});

  final String? type;
  final List<double>? coordinates;

  double? get longitude => coordinates != null && coordinates!.isNotEmpty ? coordinates!.first : null;

  double? get latitude => coordinates != null && coordinates!.length > 1 ? coordinates![1] : null;

  factory IncidentReportLocation.fromJson(Map<String, dynamic> json) => _$IncidentReportLocationFromJson(json);

  Map<String, dynamic> toJson() => _$IncidentReportLocationToJson(this);

  @override
  List<Object?> get props => [type, coordinates];
}
