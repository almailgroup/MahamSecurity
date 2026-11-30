import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/notes_documents/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

final class AttachNotesDocumentsState extends Equatable with FormzMixin {
  final ExtraInput notes;
  final List<dynamic> selectImageList;
  final List<dynamic> removeSelectImageList;
  final List<DocumentResponseModel> taskDocuments;
  final List<UploadFileResponse>? taskDocument;
  final ProgressStatus<ScheduleTaskResponse?> status;
  final AttachDocumentArgs? args;
  final int? taskStatus;

  const AttachNotesDocumentsState({
    this.notes = const ExtraInput.pure('', 2, 10000, false, false),
    this.status = const ProgressStatus.initial(),
    this.taskDocuments = const [],
    this.selectImageList = const [],
    this.removeSelectImageList = const [],
    this.taskDocument = const [],
    this.args,
    this.taskStatus,
  });

  @override
  List<Object?> get props => [notes, status, selectImageList, removeSelectImageList, taskDocuments, taskDocument, args, taskStatus];

  @override
  List<FormzInput<Object, Object?>> get inputs => [notes];

  bool get requiresCompletionDetails => taskStatus == TasksStatus.completed.value;

  bool get hasDocuments => selectImageList.isNotEmpty;

  AttachNotesDocumentsState copyWith({
    ExtraInput? notes,
    List<dynamic>? selectImageList,
    List<dynamic>? removeSelectImageList,
    List<DocumentResponseModel>? taskDocuments,
    List<UploadFileResponse>? taskDocument,
    ProgressStatus<ScheduleTaskResponse?>? status,
    AttachDocumentArgs? args,
    int? taskStatus,
  }) {
    return AttachNotesDocumentsState(
      notes: notes ?? this.notes,
      selectImageList: selectImageList ?? this.selectImageList,
      removeSelectImageList: removeSelectImageList ?? this.removeSelectImageList,
      taskDocuments: taskDocuments ?? this.taskDocuments,
      taskDocument: taskDocument ?? this.taskDocument,
      status: status ?? this.status,
      args: args ?? this.args,
      taskStatus: taskStatus ?? this.taskStatus,
    );
  }
}
