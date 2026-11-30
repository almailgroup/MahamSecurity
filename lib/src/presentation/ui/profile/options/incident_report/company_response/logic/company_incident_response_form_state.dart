import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/response/auth.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/data/services/network/response/incident_report_response_data.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

final class CompanyIncidentResponseFormState extends Equatable with FormzMixin {
  const CompanyIncidentResponseFormState({
    required this.report,
    this.action = const ExtraInput.pure(),
    this.response = const ExtraInput.pure(),
    this.selectImageList = const [],
    this.taskDocuments = const [],
    this.uploadedDocuments = const [],
    this.status = const ProgressStatus.initial(),
  });

  final IncidentReportResponseData report;
  final ExtraInput action;
  final ExtraInput response;
  final List<dynamic> selectImageList;
  final List<DocumentResponseModel> taskDocuments;
  final List<UploadFileResponse> uploadedDocuments;
  final ProgressStatus<bool> status;

  @override
  List<FormzInput<Object, Object?>> get inputs => [action, response];

  CompanyIncidentResponseFormState copyWith({
    IncidentReportResponseData? report,
    ExtraInput? action,
    ExtraInput? response,
    List<dynamic>? selectImageList,
    List<DocumentResponseModel>? taskDocuments,
    List<UploadFileResponse>? uploadedDocuments,
    ProgressStatus<bool>? status,
  }) {
    return CompanyIncidentResponseFormState(
      report: report ?? this.report,
      action: action ?? this.action,
      response: response ?? this.response,
      selectImageList: selectImageList ?? this.selectImageList,
      taskDocuments: taskDocuments ?? this.taskDocuments,
      uploadedDocuments: uploadedDocuments ?? this.uploadedDocuments,
      status: status ?? this.status,
    );
  }

  @override
  List<Object?> get props => [
    report,
    action,
    response,
    selectImageList,
    taskDocuments,
    uploadedDocuments,
    status,
  ];
}
