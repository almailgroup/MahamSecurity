import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:lottie/lottie.dart';
import 'package:path/path.dart' as path;
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/support_repository.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/modals/alert_dialog.dart' show CustomAlertDialog;
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/logic/ticket_conversation_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/ticket_conversation_view.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_list/support_ticket_flow.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/constants.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/event/event_dispatcher.dart';
import 'package:security_saas/src/utils/event/events.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

base class TicketConversationCubit extends BaseCubit<TicketConversationState> {
  TicketConversationCubit({
    required SupportRepository supportRepository,
    required LoadingHandler loadingHandler,
    required AmazonRepository amazonRepository,
    required SocketClientService socketClientService,
    required LocalStorageService localStorageService,
    required this.environment,
    this.args,
    this.requiresAssignRole = false,
  }) : _supportRepository = supportRepository,
       _loadingHandler = loadingHandler,
       _amazonRepository = amazonRepository,
       _socketClientService = socketClientService,
       _localStorageService = localStorageService,
       super(
         TicketConversationState(
           args: args,
           requiresAssignRole: requiresAssignRole,
           ticketAccessReady: (args?.isChat ?? false) || args?.ticketId == null || args!.ticketId!.isEmpty,
           assignRole: requiresAssignRole && args == null
               ? const ExtraInput.dirty('', minLength: 1)
               : const ExtraInput.pure('', 1, 10000, false, false),
         ),
       );

  final SupportRepository _supportRepository;
  final LoadingHandler _loadingHandler;
  final AmazonRepository _amazonRepository;
  final AppEnvironment environment;
  final SocketClientService _socketClientService;
  final LocalStorageService _localStorageService;
  final TicketConversationArgument? args;
  final bool requiresAssignRole;
  final ScrollController scrollController = ScrollController();

  final TextEditingController messageController = TextEditingController();
  late final SocketListener _socketListener = SocketListener(
    onConnected: _onAllEvents,
    onReconnect: _onAllEvents,
    onDisconnect: _offAllEvents,
  );
  bool _socketEventsBound = false;

  @override
  Future<void> close() {
    _socketClientService.removeListener(_socketListener);
    _socketClientService.send(SupportTicketEvent.leaveSupportChat, {'ticketId': args?.ticketId});
    _unbindSupportSocketEvents();

    if (state.status != null &&
        state.args?.status != SupportTicketType.values.firstWhere((element) => element.value == state.status).value) {
      _fireTicketStatus(SupportTicketType.values.firstWhere((element) => element.value == state.status));
    }
    return super.close();
  }

  Future<void> getChatList({bool forceRefresh = false}) async {
    emit(state.copyWith(isLoading: true));
    try {
      final result = await processRequest(
        () => _supportRepository.getChatList(
          ticketId: args?.ticketId ?? '',
          page: (state.list.length ~/ 50) + 1,
          limit: 50,
        ),
      );
      final access = state.ticketAccessReady ? null : await _resolveTicketAccess();
      if (result != null) {
        final incoming = result.where((item) => !_alreadyShowing(item)).toList();
        emit(
          state.copyWith(
            list: forceRefresh ? incoming : List.from(state.list)
              ..addAll(incoming),
            reachAtEnd: result.length < 50,
            status: access?.status ?? state.args?.status,
            args: access?.args,
            isLoading: false,
            ticketAccessReady: true,
          ),
        );
      } else {
        emit(
          state.copyWith(
            status: access?.status,
            args: access?.args,
            isLoading: false,
            ticketAccessReady: true,
          ),
        );
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(isLoading: false, ticketAccessReady: true));
    }
  }

  /// Notification opens do not know who the ticket is assigned to. Load the ticket and
  /// allow the assignee to reply.
  Future<({TicketConversationArgument? args, int? status})?> _resolveTicketAccess() async {
    final current = state.args;
    final ticketId = current?.ticketId;
    if (ticketId == null || ticketId.isEmpty) return null;
    try {
      final ticket = await processRequest(() => _supportRepository.getTicketDetails(ticketId));
      if (ticket == null) return null;
      final user = _localStorageService.userData;
      UserType? viewer;
      for (final type in UserType.values) {
        if (type.value == user?.userType) {
          viewer = type;
          break;
        }
      }
      final permissions = _localStorageService.rolePermissionList ?? const <String>[];
      final canSend = canSendSupportTicketMessage(
        ticket: ticket,
        viewer: viewer,
        viewerId: user?.id,
        viewerRoleId: user?.roleId,
        canSupervisorSend: permissions.contains(RolePermissionEnum.supervisorSupportTicketSendMessage.key),
      );
      final canClose = canCloseSupportTicket(
        ticket: ticket,
        viewer: viewer,
        viewerId: user?.id,
        canSupervisorClose: permissions.contains(RolePermissionEnum.supervisorSupportTicketClose.key),
      );
      return (
        status: ticket.status ?? current?.status,
        args: current?.copyWith(
          status: ticket.status,
          subject: ticket.subject,
          userType: ticket.userType,
          isChat: canSend,
          canClose: canClose,
        ),
      );
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return null;
    }
  }

  void titleOnChange(String value) {
    emit(state.copyWith(title: ExtraInput.dirty(value, minLength: 5, atleastOneLetter: true)));
  }

  void subTitleOnChange(String value) {
    emit(state.copyWith(subTitle: ExtraInput.dirty(value, minLength: 10, maxLength: 2000, atleastOneLetter: true)));
  }

  void assignRoleOnChange(String value) {
    emit(state.copyWith(assignRole: ExtraInput.dirty(value, minLength: 1)));
  }

  Future<void> getSupportRolesList() async {
    emit(state.copyWith(isRolesLoading: true, rolesLoadFailed: false));
    try {
      final result = await processRequest(_supportRepository.getSupportRolesList);
      emit(state.copyWith(supportRoleList: result ?? const [], isRolesLoading: false, rolesLoadFailed: result == null));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(isRolesLoading: false, rolesLoadFailed: true));
    }
  }

  Future<void> closeTicket(String ticketId, BuildContext ctx) async {
    final l10n = ctx.localizations;
    await showDialog<void>(
      context: ctx,
      builder: (context) {
        return CustomAlertDialog(
          icon: LottieBuilder.asset(LottieFiles.cancel, fit: BoxFit.cover),
          title: l10n.close,
          description: l10n.areYouSureYouWantToCloseThisTicket,
          action: Row(
            spacing: Spacing.small,
            children: [
              Flexible(
                child: ElevatedButton(
                  onPressed: () => context.pop(),
                  style: ElevatedButtonSecondaryStyle(context),
                  child: Text(l10n.cancel),
                ),
              ),
              Flexible(
                child: ElevatedButton(
                  onPressed: () async {
                    try {
                      final result = await processRequest(
                        () => _supportRepository.closeTicket(ticketId: ticketId),
                        loadingHandler: _loadingHandler.handleLoading,
                      );
                      if (result ?? false) {
                        EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
                        List<TicketListModel> tempList = List.from(state.list);
                        final index = tempList.indexWhere((ticketList) => ticketList.ticketId == ticketId);

                        if (index != -1) {
                          tempList[index] = tempList[index].copyWith(status: SupportTicketType.closed.value);
                          emit(state.copyWith(list: tempList));
                          if (context.mounted) {
                            context.pop();
                          }
                        }
                      }
                    } catch (error, stackTrace) {
                      handleError(error, stackTrace);
                    }
                  },
                  style: ElevatedButtonPrimaryStyle(context),
                  child: Text(l10n.close),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Future<void> onCreateTicket({required String subject}) async {
    emit(state.copyWith(progressStatus: const ProgressStatus.processing()));
    if (state.filePathList.isNotEmpty) {
      final uploadList = state.filePathList.where((e) => e.runtimeType != String).toList();
      await uploadLeaveDocuments(uploadList);
    }

    final assignTo = state.requiresAssignRole
        ? state.supportRoleList
              .where((role) => role.roleName == state.assignRole.value)
              .map((role) => role.id)
              .firstOrNull
        : null;

    try {
      final result = await processRequest(
        () => _supportRepository.createTicket(
          subject: subject.trim(),
          msgType: 2,
          mediaMessage: state.leaveDocument?.map((e) => e.path ?? e.fileUrl ?? '').toList() ?? [],
          message: messageController.text.trim(),
          assignTo: assignTo ?? '',
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result ?? false) {
        EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
        emit(state.copyWith(progressStatus: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(progressStatus: ProgressStatus.failed(error)));
    }
  }

  void addToFiles(List<dynamic> paths) {
    final updatedList = List<dynamic>.from(state.filePathList)..addAll(paths);
    if (updatedList.isNotEmpty) {
      emit(state.copyWith(filePathList: updatedList));
    } else {
      emit(state.copyWith(filePathList: paths));
    }
  }

  Future<void> uploadLeaveDocuments(List<dynamic> paths, {bool isEdit = false}) async {
    try {
      final xFiles = paths.map<XFile>((e) => XFile(e.path as String)).toList();
      final result = await processRequest(
        () => _amazonRepository.uploadUserImagesToS3(images: xFiles, folderType: 'support'),
        loadingHandler: _loadingHandler.handleLoading,
      );
      final responses = <UploadFileResponse>[];
      for (final file in result!) {
        final bytes = await file.xFile?.readAsBytes();
        final fileName = path.basename(file.xFile!.name);
        responses.add(
          UploadFileResponse(
            path: file.filename!,
            name: fileName,
            size: bytes?.length,
            type: 'document',
            thumbnail: file.thumbnail,
          ),
        );
      }
      emit(state.copyWith(leaveDocument: responses));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void _scrollToEnd() {
    if (state.list.length > 1) {
      if (scrollController.hasClients) {
        scrollController.animateTo(0, duration: const Duration(milliseconds: 100), curve: Curves.fastOutSlowIn);
      }
    }
  }

  void scrollToEnd(BuildContext context) {
    if (state.isLoading || state.reachAtEnd) return;
    getChatList();
  }

  void sendMessage(VoidCallback onTap) {
    if (state.socketConnected) {
      final message = messageController.text.trim();
      List<dynamic> filePathList = state.filePathList;

      messageController.clear();
      emit(state.copyWith(filePathList: []));

      if (filePathList.isNotEmpty) {
        _uploadFilesAndSendMessage(filePathList);
      } else {
        if (message.isNotEmpty) {
          _sendMessageApi(message: message, msgType: 1);
        }
      }
    } else {
      joinSupportChat();
      onTap.call();
    }
  }

  SupportMsgType _determineMsgType(List<dynamic> filePathList) {
    bool allImages = filePathList.every(_isImage);
    bool video = filePathList.every(_isVideo);

    if (allImages) {
      return SupportMsgType.image;
    } else if (video) {
      return SupportMsgType.video;
    } else {
      return SupportMsgType.pdf;
    }
  }

  bool _isImage(dynamic path) {
    if (path is! String) return false;

    return path.endsWith('.jpg') ||
        path.endsWith('.jpeg') ||
        path.endsWith('.png') ||
        path.endsWith('.gif') ||
        path.endsWith('.webp');
  }

  bool _isVideo(dynamic path) {
    if (path is! String) return false;

    return path.endsWith('.mov') || path.endsWith('.mp4') || path.endsWith('.mkv');
  }

  Future<void> _uploadFilesAndSendMessage(List<dynamic> paths, {String? message}) async {
    try {
      final xFiles = paths.map<XFile>((e) => XFile(e.path as String)).toList();
      final result = await processRequest(
        () => _amazonRepository.uploadUserImagesToS3(images: xFiles, folderType: 'support'),
        loadingHandler: _loadingHandler.handleLoading,
      );
      final responses = <UploadFileResponse>[];
      for (final file in result!) {
        final bytes = await file.xFile?.readAsBytes();
        final fileName = path.basename(file.xFile!.name);
        responses.add(
          UploadFileResponse(
            path: file.filename!,
            name: fileName,
            size: bytes?.length,
            type: 'document',
            thumbnail: file.thumbnail,
          ),
        );
      }
      emit(state.copyWith(leaveDocument: responses));
      final msgType = _determineMsgType(paths);
      _sendMessageApi(message: message, msgType: msgType.value, mediaMessage: state.selectImageList);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _sendMessageApi({String? message, required int msgType, List<String>? mediaMessage}) async {
    try {
      final result = await processRequest(
        () => _supportRepository.sendMessage(
          ticketId: args?.ticketId ?? '',
          msgType: msgType,
          mediaMessage: (mediaMessage != null)
              ? state.leaveDocument?.map((e) => e.path ?? e.fileUrl ?? '').toList() ?? []
              : [],
          message: message,
        ),
      );
      if (result ?? false) {
        _appendOutgoingMessage(message: message, msgType: msgType, mediaMessage: mediaMessage);
        _scrollToEnd();
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
    messageController.clear();
  }

  void _appendOutgoingMessage({String? message, required int msgType, List<String>? mediaMessage}) {
    final user = _localStorageService.userData;
    final outgoing = TicketListModel(
      message: message,
      msgType: msgType,
      mediaMessage: mediaMessage,
      ticketId: args?.ticketId,
      createdAt: DateTime.now(),
      userData: SendMessageUserData(name: user?.name, profileImage: user?.profileImage, userType: user?.userType),
    );
    if (_alreadyShowing(outgoing)) return;
    emit(state.copyWith(list: [outgoing, ...state.list]));
  }

  void removeImage(int index) {
    emit(state.copyWith(filePathList: List.from(state.filePathList)..removeAt(index)));
  }

  void joinSupportChat() {
    if (!_socketEventsBound) {
      _socketClientService.addListener(_socketListener);
      _socketEventsBound = true;
    }
    if (_socketClientService.connected) {
      // Shared socket may already be up, so onConnect will not fire again.
      _onAllEvents();
    } else {
      _socketClientService.connect(authorization: _localStorageService.sessionToken);
    }
  }

  void _onAllEvents() {
    if (isClosed) return;
    emit(state.copyWith(socketConnected: true));
    _unbindSupportSocketEvents();
    _socketClientService.send(SupportTicketEvent.joinSupportChat, {'ticketId': state.args?.ticketId});
    _socketClientService.listen(SupportTicketEvent.supportSendMsg, _handleSendMessage);
    _socketClientService.listen(SupportTicketEvent.closeTicket, _handleCloseTicket);
    _socketClientService.listen(SupportTicketEvent.leaveSupportChat, handleLeaveSupport);
  }

  void _offAllEvents() {
    if (isClosed) return;
    emit(state.copyWith(socketConnected: false));
    _unbindSupportSocketEvents();
  }

  void _unbindSupportSocketEvents() {
    _socketClientService.off(SupportTicketEvent.supportSendMsg);
    _socketClientService.off(SupportTicketEvent.closeTicket);
    _socketClientService.off(SupportTicketEvent.leaveSupportChat);
  }

  void _handleSendMessage(dynamic data) {
    final payload = _stringKeyMap(data);
    final ticketObj = _stringKeyMap(payload?['ticketObj']);
    if (ticketObj == null) return;
    late final TicketListModel newMessage;
    try {
      _prepareTicketJson(ticketObj);
      newMessage = TicketListModel.fromJson(ticketObj);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return;
    }
    if (_alreadyShowing(newMessage)) return;

    emit(state.copyWith(list: [newMessage, ...state.list]));
    final isFromCompany = newMessage.userData?.userType == UserType.company.value;
    final isFromSite = newMessage.userData?.userType == UserType.siteSupervisor.value;
    final isAdmin = newMessage.userData?.userType == UserType.admin.value;

    if (isFromCompany && args?.userType == UserType.guard.value ||
        isFromCompany && args?.userType == UserType.siteSupervisor.value ||
        (isFromSite && args?.userType == UserType.company.value) ||
        isAdmin) {
      if (state.status != SupportTicketType.responded.value) {
        _fireTicketStatus(SupportTicketType.responded);
      }
    } else {
      if (state.status != SupportTicketType.closed.value) {
        _fireTicketStatus(SupportTicketType.pending);
      }
    }
  }

  //
  void _fireTicketStatus(SupportTicketType supportTicketType) {
    final updatedArgs = state.args?.copyWith(status: supportTicketType.value);

    if (updatedArgs != null) {
      emit(state.copyWith(args: updatedArgs, status: supportTicketType.value));

      EventDispatcher.instance.dispatch(
        UpdateTicketStatus(status: supportTicketType.value, ticketId: updatedArgs.ticketId ?? ''),
      );
    }
  }

  void openAgain() {
    emit(state.copyWith(status: SupportTicketType.pending.value));
  }

  void resetData() {
    emit(state.copyWith(list: [], reachAtEnd: false));
  }

  void _handleCloseTicket(dynamic data) {
    if (data != null) _fireTicketStatus(SupportTicketType.closed);
  }

  void handleLeaveSupport(dynamic data) {
    _socketClientService.send(SupportTicketEvent.leaveSupportChat, {'ticketId': state.args?.ticketId});
  }

  bool _alreadyShowing(TicketListModel message) {
    final createdAt = message.createdAt;
    final text = message.message ?? '';
    final senderType = message.userData?.userType;
    final media = message.mediaMessage?.join() ?? '';
    return state.list.take(3).any((existing) {
      if ((existing.message ?? '') != text || existing.userData?.userType != senderType) return false;
      if ((existing.mediaMessage?.join() ?? '') != media) return false;
      final existingAt = existing.createdAt;
      if (createdAt == null || existingAt == null) return existing == state.list.first;
      return createdAt.difference(existingAt).inSeconds.abs() < 5;
    });
  }
}

Map<String, dynamic>? _stringKeyMap(dynamic value) {
  if (value is! Map) return null;
  return value.map((key, item) => MapEntry(key.toString(), _deepSocketValue(item)));
}

dynamic _deepSocketValue(dynamic value) {
  if (value is Map) {
    return value.map((key, item) => MapEntry(key.toString(), _deepSocketValue(item)));
  }
  if (value is List) return value.map(_deepSocketValue).toList();
  return value;
}

void _prepareTicketJson(Map<String, dynamic> json) {
  for (final key in ['ticketId', '_id', 'senderId', 'userId']) {
    final value = json[key];
    if (value != null && value is! String) json[key] = value.toString();
  }
  final createdAt = json['createdAt'];
  if (createdAt is DateTime) {
    json['createdAt'] = createdAt.toIso8601String();
  } else if (createdAt is int) {
    json['createdAt'] = DateTime.fromMillisecondsSinceEpoch(createdAt).toIso8601String();
  }
  final media = json['mediaMessage'];
  if (media is List) {
    json['mediaMessage'] = media.map((item) => item.toString()).toList();
  }
}
