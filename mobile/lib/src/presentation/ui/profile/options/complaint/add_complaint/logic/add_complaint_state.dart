import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

final class AddComplaintState extends Equatable with FormzMixin {
  const AddComplaintState({
    this.args,
    this.title = const ExtraInput.pure(),
    this.description = const ExtraInput.pure('', 5),
    this.assignRole = const ExtraInput.pure(),
    this.priority = const ExtraInput.pure(),
    this.status = const ProgressStatus.initial(),
    this.taskDocuments = const [],
    this.selectImageList = const [],
    this.removeSelectImageList = const [],
    this.taskDocument = const [],
    this.complaintRoleList = const [],
    this.isRolesLoading = false,
    this.rolesLoadFailed = false,
    this.isDocumentsProcessing = false,
  });

  final ComplaintResponseData? args;
  final ExtraInput title;
  final ExtraInput description;
  final ExtraInput assignRole;
  final ExtraInput priority;
  final ProgressStatus<bool> status;
  final List<dynamic> selectImageList;
  final List<dynamic> removeSelectImageList;
  final List<DocumentResponseModel> taskDocuments;
  final List<UploadFileResponse>? taskDocument;
  final List<SupportRoleModel> complaintRoleList;
  final bool isRolesLoading;
  final bool rolesLoadFailed;
  final bool isDocumentsProcessing;

  bool get isCreateMode => args == null;

  @override
  List<Object?> get props => [
    args,
    title,
    description,
    assignRole,
    priority,
    status,
    selectImageList,
    removeSelectImageList,
    taskDocuments,
    taskDocument,
    complaintRoleList,
    isRolesLoading,
    rolesLoadFailed,
    isDocumentsProcessing,
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [title, description, assignRole, priority];

  AddComplaintState copyWith({
    ComplaintResponseData? args,
    ExtraInput? title,
    ExtraInput? description,
    ExtraInput? assignRole,
    ExtraInput? priority,
    ProgressStatus<bool>? status,
    List<dynamic>? selectImageList,
    List<dynamic>? removeSelectImageList,
    List<DocumentResponseModel>? taskDocuments,
    List<UploadFileResponse>? taskDocument,
    List<SupportRoleModel>? complaintRoleList,
    bool? isRolesLoading,
    bool? rolesLoadFailed,
    bool? isDocumentsProcessing,
  }) {
    return AddComplaintState(
      args: args ?? this.args,
      title: title ?? this.title,
      description: description ?? this.description,
      assignRole: assignRole ?? this.assignRole,
      priority: priority ?? this.priority,
      status: status ?? this.status,
      selectImageList: selectImageList ?? this.selectImageList,
      removeSelectImageList: removeSelectImageList ?? this.removeSelectImageList,
      taskDocuments: taskDocuments ?? this.taskDocuments,
      taskDocument: taskDocument ?? this.taskDocument,
      complaintRoleList: complaintRoleList ?? this.complaintRoleList,
      isRolesLoading: isRolesLoading ?? this.isRolesLoading,
      rolesLoadFailed: rolesLoadFailed ?? this.rolesLoadFailed,
      isDocumentsProcessing: isDocumentsProcessing ?? this.isDocumentsProcessing,
    );
  }
}
