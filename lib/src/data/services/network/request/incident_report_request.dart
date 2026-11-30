import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/data.dart';

part 'incident_report_request.g.dart';

@JsonSerializable(includeIfNull: false)
class IncidentReportRequest extends Equatable {
  const IncidentReportRequest({
    this.incidentReportId,
    this.incidentTypeId,
    this.subject,
    this.description,
    this.incidentDate,
    this.document,
    this.removeDocument,
    this.address,
    this.latitude,
    this.longitude,
    this.siteId,
    this.siteResponse,
    this.companyResponse,
  });

  final String? incidentReportId;
  final String? incidentTypeId;
  final String? subject;
  final String? description;
  final String? incidentDate;
  final List<UploadFileResponse>? document;
  final List<dynamic>? removeDocument;
  final Address? address;
  final String? latitude;
  final String? longitude;
  final String? siteId;
  final Map<String, dynamic>? siteResponse;
  final Map<String, dynamic>? companyResponse;

  factory IncidentReportRequest.fromJson(Map<String, dynamic> json) => _$IncidentReportRequestFromJson(json);

  Map<String, dynamic> toJson() => _$IncidentReportRequestToJson(this);

  @override
  List<Object?> get props => [
    incidentReportId,
    incidentTypeId,
    subject,
    description,
    incidentDate,
    document,
    removeDocument,
    address,
    latitude,
    longitude,
    siteId,
    siteResponse,
    companyResponse,
  ];
}
