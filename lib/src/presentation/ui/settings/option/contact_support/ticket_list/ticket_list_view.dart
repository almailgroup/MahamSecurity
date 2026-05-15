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

class TicketListView extends StatelessWidget {
  const TicketListView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => TicketListCubit(supportRepository: RepositoryProvider.of(context)),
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
            child: SvgImageFromAsset(SvgIcons.icnAdd, color: context.colorScheme.onSurface),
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
          if (ticketList.isEmpty) {
            if (state.isLoading) {
              return SafeArea(
                child: ListView.separated(
                  padding: PaddingValue.large,
                  itemCount: 8,
                  physics: const NeverScrollableScrollPhysics(),
                  shrinkWrap: true,
                  itemBuilder: (c, _) => const SupportTicketShimmer(),
                  separatorBuilder: (c, _) => const Gap(Spacing.normal),
                ),
              );
            } else {
              return const NoTicketsView();
            }
          }
          return SafeArea(
            bottom: true,
            child: PaginationListener(
              onRefresh: (_) => cubit.onRefresh(),
              onScrollToEnd: cubit.scrollToEnd,
              child: Column(
                children: [
                  Expanded(
                    child: ListView.separated(
                      itemCount: ticketList.length + (state.isLoading ? 1 : 0),
                      padding: PaddingValue.normal.copyWith(bottom: Spacing.large),
                      separatorBuilder: (c, _) => const Gap(Spacing.normal),
                      itemBuilder: (context, index) {
                        if (index == ticketList.length) {
                          return const Center(child: LoadingIndicator());
                        }
                        final ticket = ticketList[index];
                        return _TicketCardView(
                          ticketData: ticket,
                          onPressed: () {
                            if ({UserType.supervisor}.contains(userType) &&
                                !(rolePermissionList.contains(
                                  RolePermissionEnum.supervisorSupportTicketViewChat.key,
                                ))) {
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
                  // Builder(
                  //   builder: (context) {
                  //     final loading = context.select<TicketListCubit, bool>((value) => value.state.loading);
                  //     final reachAtEnd = context.select<TicketListCubit, bool>((value) => value.state.reachAtEnd);
                  //
                  //     final showLoaderMore = loading && !reachAtEnd && ticketList.isNotEmpty;
                  //
                  //     return Visibility(
                  //       visible: showLoaderMore,
                  //       child: const Padding(
                  //         padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                  //         child: LoadingIndicator(),
                  //       ),
                  //     );
                  //   },
                  // ),
                  // Gap(mediaQueryPadding.bottom + Spacing.normal),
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
    UserType? ticketUserType = UserType.values.firstWhereOrNull((element) => element.value == ticketData.userType);
    final theme = context.theme;
    final l10n = AppLocalizations.of(context);
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();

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
            children: [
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
                    ],
                  ),
                  const Gap(Spacing.medium),
                  Text(
                    ticketData.message.toString().capitalize,
                    overflow: TextOverflow.ellipsis,
                    maxLines: 4,
                    style: theme.textTheme.labelSmall?.copyWith(color: context.colorScheme.onSurface),
                  ),
                ],
              ),
              const Gap(Spacing.medium),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          ticketData.createdAt?.convertUtcToZone(timezone, 'd MMM yy') ?? '',
                          style: theme.textTheme.labelSmall?.copyWith(color: context.colorScheme.onSurface),
                        ),
                        if ({UserType.company, UserType.supervisor}.contains(userType)) ...[
                          if ({UserType.guard, UserType.supervisor, UserType.sites}.contains(ticketUserType)) ...[
                            // const Gap(Spacing.medium),
                            LinkText(
                              textAlign: TextAlign.start,
                              spans: [
                                TextSpan(
                                  text:
                                      '${l10n.createdBy({UserType.guard}.contains(ticketUserType)
                                          ? l10n.guard
                                          : {UserType.sites}.contains(ticketUserType)
                                          ? l10n.site
                                          : l10n.supervisor)}: ',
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
                            Text(l10n.createdBy(l10n.you)),
                          ],
                        ],
                      ],
                    ),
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
