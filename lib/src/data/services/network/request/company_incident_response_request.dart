import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/services/network/response/auth.dart';

class CompanyIncidentResponseRequest extends Equatable {
  const CompanyIncidentResponseRequest({
    required this.incidentReportId,
    required this.action,
    required this.response,
    this.document,
  });

  final String incidentReportId;
  final String action;
  final String response;
  final List<UploadFileResponse>? document;

  Map<String, dynamic> toJson() => <String, dynamic>{
    'incidentReportId': incidentReportId,
    'action': action,
    'response': response,
    if (document != null && document!.isNotEmpty) 'document': document!.map((e) => e.toJson()).toList(),
  };

  @override
  List<Object?> get props => [incidentReportId, action, response, document];
}
