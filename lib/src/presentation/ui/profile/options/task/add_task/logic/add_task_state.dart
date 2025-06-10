import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

final class AddTaskState extends Equatable with FormzMixin {
  final ExtraInput title;
  final ExtraInput taskType;
  final ExtraInput guard;
  final ExtraInput fromDate;
  final ExtraInput toDate;
  final ExtraInput description;
  final List<GuardResponseData> guardList;
  final TaskResponseData? args;
  final ProgressStatus<bool> status;

  final List<dynamic> selectImageList;
  final List<dynamic> removeSelectImageList;
  final List<DocumentResponseModel> taskDocuments;
  final List<UploadFileResponse>? taskDocument;

  const AddTaskState({
    this.title = const ExtraInput.pure(),
    this.taskType = const ExtraInput.pure(),
    this.guard = const ExtraInput.pure(),
    this.fromDate = const ExtraInput.pure(),
    this.toDate = const ExtraInput.pure(),
    this.description = const ExtraInput.pure(),
    this.guardList = const [],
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
    title,
    taskType,
    guard,
    status,
    fromDate,
    toDate,
    guardList,
    description,
    args,

    selectImageList,
    removeSelectImageList,
    taskDocuments,
    taskDocument,
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [title, taskType, guard, fromDate, toDate,description];

  AddTaskState copyWith({
    ExtraInput? title,
    ExtraInput? taskType,
    ExtraInput? guard,
    ExtraInput? fromDate,
    ExtraInput? toDate,
    ExtraInput? description,
    List<GuardResponseData>? guardList,
    TaskResponseData? args,
    ProgressStatus<bool>? status,
    List<dynamic>? selectImageList,
    List<dynamic>? removeSelectImageList,
    List<DocumentResponseModel>? taskDocuments,
    List<UploadFileResponse>? taskDocument,
  }) {
    return AddTaskState(
      title: title ?? this.title,
      taskType: taskType ?? this.taskType,
      guard: guard ?? this.guard,
      fromDate: fromDate ?? this.fromDate,
      toDate: toDate ?? this.toDate,
      description: description ?? this.description,
      guardList: guardList ?? this.guardList,
      args: args ?? this.args,
      status: status ?? this.status,
      selectImageList: selectImageList ?? this.selectImageList,
      removeSelectImageList: removeSelectImageList ?? this.removeSelectImageList,
      taskDocuments: taskDocuments ?? this.taskDocuments,
      taskDocument: taskDocument ?? this.taskDocument,
    );
  }
}
