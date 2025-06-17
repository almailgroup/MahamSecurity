import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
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
  TicketListCubit get cubit => BlocProvider.of<TicketListCubit>(context);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      cubit.getTicketList();
    });
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    return Scaffold(
      appBar: CustomAppBar(
        title: AppLocalizations.of(context).support,
        action: [
          GestureDetector(
            onTap: () {
              context.push('${context.currentPath}/create-ticket').then((value) {
                if (value == true && context.mounted) {
                  return context.read<TicketListCubit>().onRefresh();
                }
              });
            },
            child: SvgImageFromAsset(SvgIcons.icnAddCircle, color: colorScheme.primary),
          ),
          const Gap(Spacing.large),
        ],
      ),
      body: BlocBuilder<TicketListCubit, TicketListState>(
        builder: (context, state) {
          if (state.list.isEmpty) {
            if (state.isLoading) {
              return ListView.separated(
                padding: PaddingValue.large,
                itemCount: 20,
                physics: const NeverScrollableScrollPhysics(),
                shrinkWrap: true,
                itemBuilder: (_, __) {
                  return const SupportTicketShimmer();
                },
                separatorBuilder: (context, index) {
                  return const Gap(Spacing.large);
                },
              );
            }
            return const Center(child: NoTicketsView());
          }
          final ticketList = state.list;
          return SafeArea(
            bottom: true,
            child: PaginationListener(
              onRefresh: (context) => cubit.onRefresh(),
              onScrollToEnd: cubit.scrollToEnd,
              child: Column(
                mainAxisAlignment: MainAxisAlignment.start,
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  if (ticketList.isEmpty && !state.isLoading) ...[
                    const NoTicketsView(),
                  ] else ...[
                    Expanded(
                      child: ListView.separated(
                        shrinkWrap: true,
                        itemCount: ticketList.length,
                        padding: PaddingValue.normal,
                        separatorBuilder: (context, index) => const Gap(Spacing.normal),
                        itemBuilder: (context, index) {
                          final loadMoreData = state.isLoading && state.list.length == index;
                          if (loadMoreData) {
                            return const Center(child: LoadingIndicator());
                          }
                          TicketListModel ticketData = ticketList[index];
                          return _TicketCardView(
                            ticketData: ticketData,
                            onPressed: () {
                              context.push(
                                '${context.currentPath}/ticket-conversation',
                                extra: TicketConversationArgument(
                                  subject: ticketData.subject,
                                  status: ticketData.status,
                                  ticketId: ticketData.ticketId,
                                  userType: ticketData.userType,
                                ),
                              );
                            },
                          );
                        },
                      ),
                    ),
                    Builder(
                      builder: (context) {
                        final loadMoreData = state.isLoading && state.list.isNotEmpty;
                        if (loadMoreData) {
                          return const Center(child: CircularProgressIndicator());
                        }
                        return const SizedBox.shrink();
                      },
                    ),
                  ],
                ],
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
                      if (userType?.value == UserType.company.value) ...[
                        if (ticketData.userData?.userType == UserType.guard.value) ...[
                          // const Gap(Spacing.medium),
                          LinkText(
                            textAlign: TextAlign.start,
                            spans: [
                              TextSpan(
                                text: 'Created by Guard: ',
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
                          const Text('Created by you'),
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
