import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/notes_documents/widgets/widgets.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

final class AttachNotesDocumentsState extends Equatable with FormzMixin {
  final ExtraInput notes;
  final List<dynamic> selectImageList;
  final List<dynamic> removeSelectImageList;
  final List<DocumentResponseModel> taskDocuments;
  final List<UploadFileResponse>? taskDocument;
  final ProgressStatus<bool> status;
  final AttachDocumentArgs? args;

  const AttachNotesDocumentsState({
    this.notes = const ExtraInput.pure(),
    this.status = const ProgressStatus.initial(),
    this.taskDocuments = const [],
    this.selectImageList = const [],
    this.removeSelectImageList = const [],
    this.taskDocument = const [],
    this.args,
  });

  @override
  // TODO: implement props
  List<Object?> get props => [notes, status, selectImageList, removeSelectImageList, taskDocuments, taskDocument, args];

  @override
  List<FormzInput<Object, Object?>> get inputs => [notes];

  AttachNotesDocumentsState copyWith({
    ExtraInput? notes,
    List<dynamic>? selectImageList,
    List<dynamic>? removeSelectImageList,
    List<DocumentResponseModel>? taskDocuments,
    List<UploadFileResponse>? taskDocument,
    ProgressStatus<bool>? status,
    AttachDocumentArgs? args,
  }) {
    return AttachNotesDocumentsState(
      notes: notes ?? this.notes,
      selectImageList: selectImageList ?? this.selectImageList,
      removeSelectImageList: removeSelectImageList ?? this.removeSelectImageList,
      taskDocuments: taskDocuments ?? this.taskDocuments,
      taskDocument: taskDocument ?? this.taskDocument,
      status: status ?? this.status,
      args: args ?? this.args,
    );
  }
}
