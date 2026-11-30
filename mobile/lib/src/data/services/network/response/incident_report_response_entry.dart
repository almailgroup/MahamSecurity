import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';

part 'incident_report_response_entry.g.dart';

@JsonSerializable()
class IncidentReportResponseEntry extends Equatable {
  const IncidentReportResponseEntry({
    this.action,
    this.response,
    this.document,
    this.createdAt,
    this.updatedAt,
  });

  final String? action;
  final String? response;
  final List<DocumentResponseModel>? document;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  bool get hasVisibleContent =>
      (action?.trim().isNotEmpty ?? false) ||
      (response?.trim().isNotEmpty ?? false) ||
      (document?.isNotEmpty ?? false);

  factory IncidentReportResponseEntry.fromJson(Map<String, dynamic> json) =>
      _$IncidentReportResponseEntryFromJson(json);

  Map<String, dynamic> toJson() => _$IncidentReportResponseEntryToJson(this);

  @override
  List<Object?> get props => [action, response, document, createdAt, updatedAt];
}
