import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/ticket_conversation_view.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

class TicketConversationState extends Equatable with FormzMixin {
  final List<TicketListModel> list;
  final int? status;
  final bool socketConnected;
  final bool reachAtEnd;
  final String? currentRouteName;
  final List<dynamic> filePathList;
  final List<String> selectImageList;
  final TicketConversationArgument? args;
  final bool isLoading;
  final List<DocumentResponseModel>? leaveDocuments;
  final List<UploadFileResponse>? leaveDocument;
  final ProgressStatus<bool> progressStatus;
  final ExtraInput title;
  final ExtraInput subTitle;
  final ExtraInput assignRole;
  final List<SupportRoleModel> supportRoleList;
  final bool isRolesLoading;
  final bool rolesLoadFailed;
  final bool requiresAssignRole;
  final bool ticketAccessReady;

  @override
  List<Object?> get props => [
    list,
    status,
    socketConnected,
    currentRouteName,
    filePathList,
    selectImageList,
    args,
    isLoading,
    leaveDocument,
    leaveDocuments,
    status,
    progressStatus,
    reachAtEnd,
    title,
    subTitle,
    assignRole,
    supportRoleList,
    isRolesLoading,
    rolesLoadFailed,
    requiresAssignRole,
    ticketAccessReady,
  ];

  const TicketConversationState({
    this.list = const [],
    this.socketConnected = false,
    this.currentRouteName,
    this.status,
    this.filePathList = const [],
    this.selectImageList = const [],
    this.args,
    this.isLoading = true,
    this.reachAtEnd = false,
    this.leaveDocument,
    this.leaveDocuments,
    this.progressStatus = const ProgressStatus.initial(),
    this.title = const ExtraInput.pure(),
    this.subTitle = const ExtraInput.pure(),
    this.assignRole = const ExtraInput.pure('', 1, 10000, false, false),
    this.supportRoleList = const [],
    this.isRolesLoading = false,
    this.rolesLoadFailed = false,
    this.requiresAssignRole = false,
    this.ticketAccessReady = false,
  });

  @override
  List<FormzInput<Object, Object?>> get inputs {
    if (args != null) return [title, subTitle];
    if (requiresAssignRole) return [title, subTitle, assignRole];
    return [title, subTitle];
  }

  TicketConversationState copyWith({
    List<TicketListModel>? list,
    int? status,
    bool? socketConnected,
    bool? reachAtEnd,
    String? currentRouteName,
    List<dynamic>? filePathList,
    List<String>? selectImageList,
    TicketConversationArgument? args,
    bool? isLoading,
    List<DocumentResponseModel>? leaveDocuments,
    List<UploadFileResponse>? leaveDocument,
    ProgressStatus<bool>? progressStatus,
    ExtraInput? title,
    ExtraInput? subTitle,
    ExtraInput? assignRole,
    List<SupportRoleModel>? supportRoleList,
    bool? isRolesLoading,
    bool? rolesLoadFailed,
    bool? requiresAssignRole,
    bool? ticketAccessReady,
  }) {
    return TicketConversationState(
      list: list ?? this.list,
      status: status ?? this.status,
      socketConnected: socketConnected ?? this.socketConnected,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      currentRouteName: currentRouteName ?? this.currentRouteName,
      filePathList: filePathList ?? this.filePathList,
      selectImageList: selectImageList ?? this.selectImageList,
      args: args ?? this.args,
      isLoading: isLoading ?? this.isLoading,
      leaveDocuments: leaveDocuments ?? this.leaveDocuments,
      leaveDocument: leaveDocument ?? this.leaveDocument,
      progressStatus: progressStatus ?? this.progressStatus,
      title: title ?? this.title,
      subTitle: subTitle ?? this.subTitle,
      assignRole: assignRole ?? this.assignRole,
      supportRoleList: supportRoleList ?? this.supportRoleList,
      isRolesLoading: isRolesLoading ?? this.isRolesLoading,
      rolesLoadFailed: rolesLoadFailed ?? this.rolesLoadFailed,
      requiresAssignRole: requiresAssignRole ?? this.requiresAssignRole,
      ticketAccessReady: ticketAccessReady ?? this.ticketAccessReady,
    );
  }
}
