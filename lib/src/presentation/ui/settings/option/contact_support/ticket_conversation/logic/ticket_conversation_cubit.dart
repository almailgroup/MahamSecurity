import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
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
import 'package:security_saas/src/utils/constants.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/event/event_dispatcher.dart';
import 'package:security_saas/src/utils/event/events.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

base class TicketConversationCubit extends BaseCubit<TicketConversationState> {
  TicketConversationCubit({
    required SupportRepository supportRepository,
    required LoadingHandler loadingHandler,
    required UserRepository userRepository,
    required SocketClientService socketClientService,
    required LocalStorageService localStorageService,
    required this.environment,
    this.args,
  }) : _supportRepository = supportRepository,
       _loadingHandler = loadingHandler,
       _userRepository = userRepository,
       _socketClientService = socketClientService,
       _localStorageService = localStorageService,
       super(TicketConversationState(args: args));

  final SupportRepository _supportRepository;
  final LoadingHandler _loadingHandler;
  final UserRepository _userRepository;
  final AppEnvironment environment;
  final SocketClientService _socketClientService;
  final LocalStorageService _localStorageService;
  final TicketConversationArgument? args;
  final ScrollController scrollController = ScrollController();

  final TextEditingController messageController = TextEditingController();

  @override
  Future<void> close() {
    _socketClientService.off(SupportTicketEvent.leaveSupportChat);
    _socketClientService.off(SupportTicketEvent.supportSendMsg);
    _socketClientService.dispose();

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
      if (result != null) {
        emit(
          state.copyWith(
            list: forceRefresh ? result : List.from(state.list)
              ..addAll(result),
            reachAtEnd: result.length < 50,
            status: state.args?.status,
            isLoading: false,
          ),
        );
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(isLoading: false));
    }
  }

  void titleOnChange(String value) {
    emit(state.copyWith(title: ExtraInput.dirty(value, minLength: 5, atleastOneLetter: true)));
  }

  void subTitleOnChange(String value) {
    emit(state.copyWith(subTitle: ExtraInput.dirty(value, minLength: 10, atleastOneLetter: true)));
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

    try {
      final result = await processRequest(
        () => _supportRepository.createTicket(
          subject: subject.trim(),
          msgType: 2,
          mediaMessage: state.leaveDocument?.map((e) => e.path).toList() ?? [],
          message: messageController.text.trim(),
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result ?? false) {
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
      final result = await processRequest(
        () => _userRepository.uploadMultipleFiles(files: paths, type: 'support'),
        loadingHandler: _loadingHandler.handleLoading,
      );

      if (result != null) {
        emit(state.copyWith(leaveDocument: result));
      }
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
        _uploadFilesAndSendMessage(filePathList, message);
      } else {
        if (message.isNotEmpty) {
          _sendMessageApi(message: message, msgType: 1);
        }
      }
    } else {
      _socketClientService.dispose();
      _socketClientService.off(SupportTicketEvent.joinSupportChat);
      _scrollToEnd();
      resetData();
      getChatList();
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

  Future<void> _uploadFilesAndSendMessage(List<dynamic> paths, String message) async {
    try {
      final result = await processRequest(
        () => _userRepository.uploadMultipleFiles(files: paths, type: 'support'),
        loadingHandler: _loadingHandler.handleLoading,
      );

      if (result != null) {
        emit(state.copyWith(leaveDocument: result));
        final msgType = _determineMsgType(paths);
        _sendMessageApi(message: message, msgType: msgType.value, mediaMessage: state.selectImageList);
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _sendMessageApi({required String message, required int msgType, List<String>? mediaMessage}) async {
    try {
      final result = await processRequest(
        () => _supportRepository.sendMessage(
          ticketId: args?.ticketId ?? '',
          msgType: msgType,
          mediaMessage: (mediaMessage != null) ? state.leaveDocument?.map((e) => e.path).toList() ?? [] : [],
          message: message,
        ),
      );
      if (result ?? false) {
        _scrollToEnd();
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
    messageController.clear();
  }

  void removeImage(int index) {
    emit(state.copyWith(filePathList: List.from(state.filePathList)..removeAt(index)));
  }

  void joinSupportChat() {
    if (!_socketClientService.connected) {
      _socketClientService.connect(authorization: _localStorageService.sessionToken);
    } else {
      //Socket Already Connected
      emit(state.copyWith(socketConnected: true));
    }
    _socketClientService.addListener(SocketListener(onConnected: _onAllEvents, onDisconnect: _offAllEvents));
  }

  void _onAllEvents() {
    emit(state.copyWith(socketConnected: true));
    _socketClientService.send(SupportTicketEvent.joinSupportChat, {'ticketId': state.args?.ticketId});
    _socketClientService.listen(SupportTicketEvent.supportSendMsg, _handleSendMessage);
    _socketClientService.listen(SupportTicketEvent.closeTicket, _handleCloseTicket);
    _socketClientService.listen(SupportTicketEvent.leaveSupportChat, handleLeaveSupport);
  }

  void _offAllEvents() {
    emit(state.copyWith(socketConnected: false));
    _socketClientService.off(SupportTicketEvent.joinSupportChat);
    _socketClientService.off(SupportTicketEvent.supportSendMsg);
    _socketClientService.off(SupportTicketEvent.closeTicket);
    _socketClientService.off(SupportTicketEvent.leaveSupportChat);
  }

  void _handleSendMessage(dynamic data) {
    final ticketObj = data['ticketObj'] as Map<String, dynamic>;
    final newMessage = TicketListModel.fromJson(ticketObj);

    emit(state.copyWith(list: [newMessage, ...state.list]));
    final isFromCompany = newMessage.userData?.userType == UserType.company.value;
    final isFromSite = newMessage.userData?.userType == UserType.sites.value;
    final isAdmin = newMessage.userData?.userType == UserType.admin.value;

    if (isFromCompany && args?.userType == UserType.guard.value ||
        isFromCompany && args?.userType == UserType.sites.value ||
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
}
