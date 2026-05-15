import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

final class AddComplaintState extends Equatable with FormzMixin {
  const AddComplaintState({
    this.args,
    this.title = const ExtraInput.pure(),
    this.description = const ExtraInput.pure(),
    this.status = const ProgressStatus.initial(),
    this.taskDocuments = const [],
    this.selectImageList = const [],
    this.removeSelectImageList = const [],
    this.taskDocument = const [],
  });

  final ComplaintResponseData? args;
  final ExtraInput title;
  final ExtraInput description;
  final ProgressStatus<bool> status;
  final List<dynamic> selectImageList;
  final List<dynamic> removeSelectImageList;
  final List<DocumentResponseModel> taskDocuments;
  final List<UploadFileResponse>? taskDocument;

  @override
  List<Object?> get props => [
    args,
    title,
    description,
    status,
    selectImageList,
    removeSelectImageList,
    taskDocuments,
    taskDocument,
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [title, description];

  AddComplaintState copyWith({
    ComplaintResponseData? args,
    ExtraInput? title,
    ExtraInput? description,
    ProgressStatus<bool>? status,
    List<dynamic>? selectImageList,
    List<dynamic>? removeSelectImageList,
    List<DocumentResponseModel>? taskDocuments,
    List<UploadFileResponse>? taskDocument,
  }) {
    return AddComplaintState(
      args: args ?? this.args,
      title: title ?? this.title,
      description: description ?? this.description,
      status: status ?? this.status,
      selectImageList: selectImageList ?? this.selectImageList,
      removeSelectImageList: removeSelectImageList ?? this.removeSelectImageList,
      taskDocuments: taskDocuments ?? this.taskDocuments,
      taskDocument: taskDocument ?? this.taskDocument,
    );
  }
}
