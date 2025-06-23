import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

final class UpdateComplaintState extends Equatable with FormzMixin {
  final ExtraInput complaintStatus;
  final ExtraInput reply;
  final ComplaintResponseData? args;
  final ProgressStatus<bool> status;

  final List<dynamic> selectImageList;
  final List<dynamic> removeSelectImageList;
  final List<DocumentResponseModel> taskDocuments;
  final List<UploadFileResponse>? taskDocument;

  const UpdateComplaintState({
    this.complaintStatus = const ExtraInput.pure(),
    this.reply = const ExtraInput.pure(),
    this.args,
    this.status = const ProgressStatus.initial(),

    this.taskDocuments = const [],
    this.selectImageList = const [],
    this.removeSelectImageList = const [],
    this.taskDocument = const [],
  });

  @override
  // TODO: implement props
  List<Object?> get props => [
    reply,
    complaintStatus,
    status,
    args,
    selectImageList,
    removeSelectImageList,
    taskDocuments,
    taskDocument,
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [reply, complaintStatus];

  UpdateComplaintState copyWith({
    ExtraInput? reply,
    ExtraInput? complaintStatus,
    ComplaintResponseData? args,
    ProgressStatus<bool>? status,
    List<dynamic>? selectImageList,
    List<dynamic>? removeSelectImageList,
    List<DocumentResponseModel>? taskDocuments,
    List<UploadFileResponse>? taskDocument,
  }) {
    return UpdateComplaintState(
      complaintStatus: complaintStatus ?? this.complaintStatus,
      reply: reply ?? this.reply,
      args: args ?? this.args,
      status: status ?? this.status,
      selectImageList: selectImageList ?? this.selectImageList,
      removeSelectImageList: removeSelectImageList ?? this.removeSelectImageList,
      taskDocuments: taskDocuments ?? this.taskDocuments,
      taskDocument: taskDocument ?? this.taskDocument,
    );
  }
}
