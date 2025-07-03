import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/pagination_listener.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/ticket_conversation_view.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_list/logic/ticket_list_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_list/logic/ticket_list_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_list/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class TicketListView extends StatelessWidget {
  const TicketListView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => TicketListCubit(
            supportRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: const _TicketListView(),
    );
  }
}

class _TicketListView extends StatefulWidget {
  const _TicketListView();

  @override
  State<_TicketListView> createState() => _TicketListViewState();
}

class _TicketListViewState extends State<_TicketListView> {
  TicketListCubit get cubit => context.read<TicketListCubit>();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      cubit.getTicketList();
    });
  }

  @override
  Widget build(BuildContext context) {
    final localizations = AppLocalizations.of(context);
    final mediaQueryPadding = context.mediaQueryPadding;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return Scaffold(
      appBar: CustomAppBar(
        title: localizations.support,
        action: [
          GestureDetector(
            onTap: () {
              context.push('${context.currentPath}/create-ticket').then((value) {
                if (value == true && context.mounted) {
                  cubit.onRefresh();
                }
              });
            },
            child: SvgImageFromAsset(SvgIcons.icnAddCircle, color: context.colorScheme.primary),
          ),
          const Gap(Spacing.large),
        ],
      ),
      body: BlocBuilder<TicketListCubit, TicketListState>(
        builder: (context, state) {
          final ticketList = state.list;
          if ({UserType.supervisor}.contains(userType) &&
              !(rolePermissionList.contains(RolePermissionEnum.supervisorSupportTicketList.key))) {
            return const SizedBox.shrink();
          }
          if (state.isLoading) {
            return ListView.separated(
              padding: PaddingValue.large,
              itemCount: 8,
              physics: const NeverScrollableScrollPhysics(),
              shrinkWrap: true,
              itemBuilder: (_, __) => const SupportTicketShimmer(),
              separatorBuilder: (_, __) => const Gap(Spacing.normal),
            );
          }
          return (ticketList.isEmpty)
              ? EmptyStateView<TicketListCubit>(
                loadingWidget: ListView.separated(
                  padding: PaddingValue.large,
                  itemCount: 8,
                  physics: const NeverScrollableScrollPhysics(),
                  shrinkWrap: true,
                  itemBuilder: (_, __) => const SupportTicketShimmer(),
                  separatorBuilder: (_, __) => const Gap(Spacing.normal),
                ),
                onRetry: () => cubit.onRefresh(),
                placeholder: SafeArea(
                  minimum: const EdgeInsets.all(Spacing.xLarge),
                  child: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200),
                    title: localizations.noTicketsFound,
                    description: localizations.pleaseAddTicketsUsingTheTopRightButton,
                  ),
                ),
              )
              : SafeArea(
                bottom: true,
                child: PaginationListener(
                  onRefresh: (_) => cubit.onRefresh(),
                  onScrollToEnd: cubit.scrollToEnd,
                  child: ListView.separated(
                    itemCount: ticketList.length + (state.isLoading ? 1 : 0),
                    padding: PaddingValue.normal.copyWith(bottom: mediaQueryPadding.bottom + Spacing.large),
                    separatorBuilder: (_, __) => const Gap(Spacing.normal),
                    itemBuilder: (context, index) {
                      if (index == ticketList.length) {
                        return const Center(child: LoadingIndicator());
                      }

                      final ticket = ticketList[index];
                      return _TicketCardView(
                        ticketData: ticket,
                        onPressed: () {
                          if ({UserType.supervisor}.contains(userType) &&
                              !(rolePermissionList.contains(RolePermissionEnum.supervisorSupportTicketViewChat.key))) {
                            return;
                          }
                          context.push(
                            '${context.currentPath}/ticket-conversation',
                            extra: TicketConversationArgument(
                              subject: ticket.subject,
                              status: ticket.status,
                              ticketId: ticket.ticketId,
                              userType: ticket.userType,
                            ),
                          );
                        },
                      );
                    },
                  ),
                ),
              );
        },
      ),
    );
  }
}

class _TicketCardView extends StatelessWidget {
  final TicketListModel ticketData;
  final VoidCallback onPressed;

  const _TicketCardView({required this.ticketData, required this.onPressed});

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final theme = context.theme;
    return Material(
      clipBehavior: Clip.hardEdge,
      borderRadius: ShapeBorderRadius.medium,
      color: context.colorScheme.surfaceContainerHighest,
      child: InkWell(
        splashColor: Colors.transparent,
        onTap: onPressed,
        child: Padding(
          padding: PaddingValue.normal,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: <Widget>[
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Text(
                          ticketData.subject.toString().capitalize,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: theme.textTheme.titleMedium?.copyWith(color: context.colorScheme.onSurface),
                        ),
                      ),
                      /*  const Gap(Spacing.small),
                      if (userType == UserType.company && ticketData.status != SupportTicketType.closed.value&&ticketData.userData?.userType == UserType.guard.value)
                        GestureDetector(
                          behavior: HitTestBehavior.opaque,
                          onTap: () => context.read<TicketListCubit>().closeTicket(ticketData.ticketId ?? ''),
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: Spacing.medium,
                              vertical: Spacing.small,
                            ),
                            decoration: BoxDecoration(
                              borderRadius: ShapeBorderRadius.small,
                              color: context.colorScheme.error.applyOpacity(0.2),
                            ),
                            child: Text(
                              AppLocalizations.of(context).close,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: theme.textTheme.bodyMedium?.copyWith(color: context.colorScheme.error),
                            ),
                          ),
                        ),*/
                    ],
                  ),
                  const Gap(Spacing.medium),
                  Text(
                    ticketData.message.toString().capitalize,
                    overflow: TextOverflow.ellipsis,
                    maxLines: 4,
                    style: theme.textTheme.labelSmall?.copyWith(color: context.colorScheme.onSurfaceVariant),
                  ),
                ],
              ),
              const Gap(Spacing.medium),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        DateTime.parse(ticketData.createdAt.toString()).toLocalString('d MMM yy'),
                        style: theme.textTheme.labelSmall?.copyWith(color: context.colorScheme.onSurfaceVariant),
                      ),
                      if (userType?.value == UserType.company.value ||
                          userType?.value == UserType.supervisor.value) ...[
                        if (ticketData.userData?.userType == UserType.guard.value) ...[
                          // const Gap(Spacing.medium),
                          LinkText(
                            textAlign: TextAlign.start,
                            spans: [
                              TextSpan(
                                text: '${AppLocalizations.of(context).createdByGuard}: ',
                                style: TextStyle(color: context.colorScheme.onPrimaryContainer, fontSize: 12),
                              ),
                              TextSpan(
                                text: ticketData.userData?.name ?? '',
                                style: TextStyle(
                                  color: context.colorScheme.onSurface,
                                  fontWeight: FontWeight.w500,
                                  fontSize: 14,
                                ),
                              ),
                            ],
                          ),
                        ] else ...[
                          Text(AppLocalizations.of(context).createdByYou),
                        ],
                      ],
                    ],
                  ),

                  TicketStatus(
                    status: SupportTicketType.values.firstWhere((element) => element.value == ticketData.status).name,
                    supportTicketType: SupportTicketType.values.firstWhere(
                      (element) => element.value == ticketData.status,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
