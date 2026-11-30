import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/pagination_listener.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/logic/ticket_conversation_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/logic/ticket_conversation_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_list/support_ticket_flow.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_list/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class TicketConversationArgument {
  final int? status;
  final String? ticketId;
  final String? subject;
  final String? eventId;
  final String? propertyBookingId;
  final String? senderType;
  final String? participantId;
  final String? userImage;
  final int? userType;
  final bool? isChat;
  final bool? canClose;

  TicketConversationArgument({
    required this.subject,
    required this.status,
    this.ticketId,
    this.eventId,
    this.propertyBookingId,
    this.participantId,
    this.senderType,
    this.userImage,
    this.userType,
    this.isChat,
    this.canClose,
  });

  Map<String, dynamic> toMap() {
    return {
      'subject': subject,
      'status': status,
      'ticketId': ticketId,
      'eventId': eventId,
      'propertyId': propertyBookingId,
      'participantId': participantId,
      'senderType': senderType,
      'userImage': userImage,
      'userType': userType,
      'isChat': isChat,
      'canClose': canClose,
    };
  }

  factory TicketConversationArgument.fromMap(Map<String, dynamic> map) {
    return TicketConversationArgument(
      subject: map['subject'] as String?,
      status: map['status'] as int?,
      ticketId: map['ticketId'] as String?,
      eventId: map['eventId'] as String?,
      propertyBookingId: map['propertyId'] as String?,
      participantId: map['participantId'] as String?,
      senderType: map['senderType'] as String?,
      userImage: map['userImage'] as String?,
      userType: map['userType'] as int?,
      isChat: map['isChat'] as bool?,
      canClose: map['canClose'] as bool?,
    );
  }

  TicketConversationArgument copyWith({
    int? status,
    String? ticketId,
    String? subject,
    String? eventId,
    String? propertyBookingId,
    String? senderType,
    String? participantId,
    String? userImage,
    int? userType,
    bool? isChat,
    bool? canClose,
  }) {
    return TicketConversationArgument(
      status: status ?? this.status,
      ticketId: ticketId ?? this.ticketId,
      subject: subject ?? this.subject,
      eventId: eventId ?? this.eventId,
      propertyBookingId: propertyBookingId ?? this.propertyBookingId,
      senderType: senderType ?? this.senderType,
      participantId: participantId ?? this.participantId,
      userImage: userImage ?? this.userImage,
      userType: userType ?? this.userType,
      isChat: isChat ?? this.isChat,
      canClose: canClose ?? this.canClose,
    );
  }
}

class TicketConversationView extends StatelessWidget {
  final TicketConversationArgument? args;

  const TicketConversationView({super.key, this.args});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => TicketConversationCubit(
        supportRepository: RepositoryProvider.of(context),
        args: args,
        loadingHandler: LoadingDialogHandler(context: context),
        amazonRepository: RepositoryProvider.of(context),
        environment: DependencyHelper.instance.get(),
        socketClientService: DependencyHelper.instance.get(),
        localStorageService: DependencyHelper.instance.get(),
      ),
      child: const _TicketConversationView(),
    );
  }
}

class _TicketConversationView extends StatefulWidget {
  const _TicketConversationView();

  @override
  State<_TicketConversationView> createState() => _TicketConversationViewState();
}

class _TicketConversationViewState extends State<_TicketConversationView> {
  TicketConversationCubit get cubit => BlocProvider.of<TicketConversationCubit>(context);

  @override
  void initState() {
    cubit.joinSupportChat();
    cubit.getChatList();
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);

    final colorScheme = context.colorScheme;

    final isSupervisor = {UserType.companyRole}.contains(userType);
    final canView =
        !isSupervisor || rolePermissionList.contains(RolePermissionEnum.supervisorSupportTicketViewChat.key);

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: cubit.state.args?.subject?.capitalize ?? '', centerTitle: false),
        body: const AccessDeniedView(),
      );
    }

    return Scaffold(
      appBar: CustomAppBar(
        title: cubit.state.args?.subject?.capitalize ?? '',
        centerTitle: false,
        action: [
          const Gap(Spacing.small),
          BlocSelector<TicketConversationCubit, TicketConversationState, ({int? status, List<TicketListModel> list})>(
            builder: (context, state) {
              return state.list.isEmpty || state.status == null
                  ? const SizedBox.shrink()
                  : TicketStatus(
                      status: SupportTicketType.values.firstWhere((element) => element.value == state.status).name,
                      supportTicketType: SupportTicketType.values.firstWhere(
                        (element) => element.value == state.status,
                      ),
                    );
            },
            selector: (state) => (status: state.status, list: state.list),
          ),
          const Gap(Spacing.small),

          BlocSelector<
            TicketConversationCubit,
            TicketConversationState,
            ({int? status, String ticketId, bool canClose})
          >(
            selector: (state) =>
                (status: state.status, ticketId: state.args?.ticketId ?? '', canClose: state.args?.canClose ?? false),
            builder: (context, state) {
              if (state.status == SupportTicketType.closed.value || !state.canClose) {
                return const SizedBox.shrink();
              } else {
                return PopupMenuButton(
                  style: const ButtonStyle(
                    visualDensity: VisualDensity.compact,
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  ),
                  tooltip: AppLocalizations.of(context).close,
                  icon: Icon(Icons.more_vert, color: context.colorScheme.onSurface),
                  offset: const Offset(1, 30),
                  padding: EdgeInsets.zero,
                  itemBuilder: (context) {
                    return <PopupMenuItem<String>>[
                      PopupMenuItem<String>(
                        padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.none),
                        value: 'close',
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          spacing: Spacing.small,
                          children: [
                            SvgImageFromAsset(SvgIcons.icnCloseCircle, color: colorScheme.error),
                            Text(AppLocalizations.of(context).close),
                          ],
                        ),
                      ),
                    ];
                  },
                  onSelected: (value) {
                    if (value == 'close') {
                      cubit.closeTicket(state.ticketId, context);
                    }
                  },
                );
              }
            },
          ),
          const Gap(Spacing.normal),
        ],
      ),
      body: BlocBuilder<TicketConversationCubit, TicketConversationState>(
        builder: (context, state) {
          return PaginationListener(
            onScrollToEnd: cubit.scrollToEnd,
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                if (state.isLoading && state.list.isEmpty) const Center(child: LoadingIndicator()),
                if (state.list.isNotEmpty)
                  Expanded(
                    child: ListView.separated(
                      controller: cubit.scrollController,
                      physics: state.list.isNotEmpty
                          ? const ClampingScrollPhysics()
                          : const NeverScrollableScrollPhysics(),
                      itemCount: state.list.length,
                      reverse: true,
                      padding: PaddingValue.medium,
                      separatorBuilder: (context, index) => const Gap(4),
                      itemBuilder: (context, index) {
                        final conversation = state.list[index];
                        return MessageView(
                          videoBaseUrl: cubit.environment.imageBaseUrl,
                          messageList: state.list,
                          index: index,
                          supportMessage: conversation,
                          isUser: isSupportTicketMessageOnViewerSide(
                            messageUserType: conversation.userData?.userType,
                            viewerUserType: userType?.value,
                            ticketCreatorUserType: state.args?.userType,
                          ),
                        );
                      },
                    ),
                  ),
              ],
            ),
          );
        },
      ),
      bottomNavigationBar: BlocBuilder<TicketConversationCubit, TicketConversationState>(
        builder: (context, state) {
          if (state.isLoading && state.list.isEmpty) {
            return const SizedBox.shrink();
          }
          final ticketIsClosed = state.status == SupportTicketType.closed.value;
          // A guard can reply on an open ticket even before assignment details load.
          final guardCanReply = userType == UserType.guard && !ticketIsClosed;
          final canSend = (state.args?.isChat ?? false) || guardCanReply;
          if (!state.ticketAccessReady && !canSend) {
            return const SizedBox.shrink();
          }
          if (ticketIsClosed && userType == UserType.guard) {
            return SafeArea(
              child: Padding(
                padding: const EdgeInsetsGeometry.symmetric(horizontal: Spacing.medium),
                child: ElevatedButton(
                  onPressed: () => cubit.openAgain(),
                  style: ElevatedButtonPrimaryStyle(context),
                  child: Text(AppLocalizations.of(context).openAgain),
                ),
              ),
            );
          }
          if (!canSend) {
            if (state.status == SupportTicketType.closed.value) {
              return Container(height: context.bottomPadding);
            }
            return SafeArea(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.normal),
                child: Text(
                  AppLocalizations.of(context).ticketApprovedViewOnly,
                  textAlign: TextAlign.center,
                  style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w500),
                ),
              ),
            );
          }
          return SafeArea(
            minimum: EdgeInsets.only(
              left: Spacing.medium,
              right: Spacing.medium,
              top: Spacing.small,
              bottom: MediaQuery.of(context).viewInsets == EdgeInsets.zero
                  ? 0
                  : context.mediaQuery.viewInsets.bottom + 10,
            ),
            child: IntrinsicHeight(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  if (state.filePathList.isNotEmpty) ...[
                    SizedBox(
                      height: 80,
                      child: ListView.separated(
                        keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                        itemCount: state.filePathList.length,
                        scrollDirection: Axis.horizontal,
                        separatorBuilder: (context, index) => const Gap(Spacing.medium),
                        itemBuilder: (context, index) {
                          dynamic fileLocalPath;
                          fileLocalPath = state.filePathList[index].path ?? '';

                          return PickedDocumentView(filePath: fileLocalPath, index: index);
                        },
                      ),
                    ),
                    const Gap(Spacing.small),
                  ],
                  MessageTextField(messageController: cubit.messageController),
                  const Gap(Spacing.large),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}
