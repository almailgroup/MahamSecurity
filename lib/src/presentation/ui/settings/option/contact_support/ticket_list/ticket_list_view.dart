import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/dashboard_summary_model.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/pagination_listener.dart';
import 'package:security_saas/src/presentation/logic/dashboard_summary/dashboard_summary.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/ticket_conversation_view.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_list/logic/ticket_list_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_list/logic/ticket_list_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_list/support_ticket_flow.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_list/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/settings/widgets/settings_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

class SupportTicketEntryView extends StatelessWidget {
  const SupportTicketEntryView({super.key});

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    if (userType == UserType.company || userType == UserType.companyRole) {
      return const _SupportTicketCategoriesView();
    }
    if (userType == UserType.siteManagement) {
      return const _SiteManagementSupportTicketCategoriesView();
    }
    if (userType == UserType.siteSupervisor) {
      return const _SiteSupervisorSupportTicketCategoriesView();
    }
    return const TicketListView();
  }
}

class _SupportTicketCategoriesView extends StatelessWidget {
  const _SupportTicketCategoriesView();

  @override
  Widget build(BuildContext context) {
    final localizations = AppLocalizations.of(context);
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final dashboardSummary = context.select<DashboardSummaryBloc, DashboardSummaryModel?>(
      (bloc) => bloc.state.summary,
    );
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final canManageTickets =
        userType == UserType.company ||
        (userType == UserType.companyRole &&
            rolePermissionList.contains(RolePermissionEnum.supervisorSupportTicketList.key));

    final categoryWidgets = <Widget>[
      MenuListWidget(
        showIcon: false,
        title: localizations.admin,
        badgeCount: dashboardSummary?.pendingAdminSupportTickets,
        onTap: () => context.push(
          '${context.currentPath}/list',
          extra: const SupportTicketListArgument(adminTickets: true),
        ),
      ),
      if (canManageTickets) ...[
        MenuListWidget(
          showIcon: false,
          title: localizations.employee,
          badgeCount: dashboardSummary?.pendingEmployeeSupportTickets,
          onTap: () => context.push(
            '${context.currentPath}/list',
            extra: const SupportTicketListArgument(filterUserType: 5),
          ),
        ),
        MenuListWidget(
          showIcon: false,
          title: localizations.sitesManagement,
          badgeCount: dashboardSummary?.pendingSiteManagementSupportTicketsCount,
          onTap: () => context.push(
            '${context.currentPath}/list',
            extra: SupportTicketListArgument(filterUserType: UserType.siteManagement.value),
          ),
        ),
        MenuListWidget(
          showIcon: false,
          title: localizations.siteSupervisor,
          badgeCount: dashboardSummary?.pendingSiteSupervisorSupportTicketsCount,
          onTap: () => context.push(
            '${context.currentPath}/list',
            extra: SupportTicketListArgument(filterUserType: UserType.siteSupervisor.value),
          ),
        ),
      ],
    ];

    return Scaffold(
      appBar: CustomAppBar(title: localizations.support),
      body: Scrollbar(
        child: CustomScrollView(
          slivers: [
            const SliverGap(Spacing.normal),
            buildSectionWidget(context: context, title: localizations.support, items: categoryWidgets),
          ],
        ),
      ),
    );
  }
}

class _SiteManagementSupportTicketCategoriesView extends StatelessWidget {
  const _SiteManagementSupportTicketCategoriesView();

  @override
  Widget build(BuildContext context) {
    final localizations = AppLocalizations.of(context);
    final dashboardSummary = context.select<DashboardSummaryBloc, DashboardSummaryModel?>(
      (bloc) => bloc.state.summary,
    );

    final categoryWidgets = <Widget>[
      MenuListWidget(
        showIcon: false,
        title: localizations.sitesManagement,
        badgeCount: dashboardSummary?.pendingSiteManagementSupportTicketsCount,
        onTap: () => context.push(
          '${context.currentPath}/list',
          extra: const SupportTicketListArgument(listScope: 'own', filterUserType: 6),
        ),
      ),
      MenuListWidget(
        showIcon: false,
        title: localizations.siteSupervisor,
        badgeCount: dashboardSummary?.pendingSiteSupervisorSupportTicketsCount,
        onTap: () => context.push(
          '${context.currentPath}/list',
          extra: const SupportTicketListArgument(listScope: 'assigned', filterUserType: 8),
        ),
      ),
      MenuListWidget(
        showIcon: false,
        title: localizations.employee,
        onTap: () => context.push(
          '${context.currentPath}/list',
          extra: const SupportTicketListArgument(listScope: 'assigned', filterUserType: 5),
        ),
      ),
    ];

    return Scaffold(
      appBar: CustomAppBar(title: localizations.support),
      body: Scrollbar(
        child: CustomScrollView(
          slivers: [
            const SliverGap(Spacing.normal),
            buildSectionWidget(context: context, title: localizations.support, items: categoryWidgets),
          ],
        ),
      ),
    );
  }
}

class _SiteSupervisorSupportTicketCategoriesView extends StatelessWidget {
  const _SiteSupervisorSupportTicketCategoriesView();

  @override
  Widget build(BuildContext context) {
    final localizations = AppLocalizations.of(context);
    final dashboardSummary = context.select<DashboardSummaryBloc, DashboardSummaryModel?>(
      (bloc) => bloc.state.summary,
    );

    final categoryWidgets = <Widget>[
      MenuListWidget(
        showIcon: false,
        title: localizations.siteSupervisor,
        onTap: () => context.push(
          '${context.currentPath}/list',
          extra: const SupportTicketListArgument(listScope: 'own'),
        ),
      ),
      MenuListWidget(
        showIcon: false,
        title: localizations.employee,
        badgeCount: dashboardSummary?.pendingEmployeeSupportTickets,
        onTap: () => context.push(
          '${context.currentPath}/list',
          extra: const SupportTicketListArgument(listScope: 'assigned', filterUserType: 5),
        ),
      ),
    ];

    return Scaffold(
      appBar: CustomAppBar(title: localizations.support),
      body: Scrollbar(
        child: CustomScrollView(
          slivers: [
            const SliverGap(Spacing.normal),
            buildSectionWidget(context: context, title: localizations.support, items: categoryWidgets),
          ],
        ),
      ),
    );
  }
}

String supportTicketCategoryTitle(
  AppLocalizations localizations,
  SupportTicketListArgument? argument, {
  UserType? loggedInUserType,
}) {
  if (argument?.adminTickets ?? false) return localizations.admin;
  if (argument?.isOwnList ?? false) {
    return switch (loggedInUserType) {
      UserType.siteManagement => localizations.sitesManagement,
      UserType.siteSupervisor => localizations.siteSupervisor,
      _ => localizations.supportTicket,
    };
  }
  final categoryUserType = UserType.values.firstWhereOrNull((element) => element.value == argument?.filterUserType);
  return switch (categoryUserType) {
    UserType.admin => localizations.admin,
    UserType.guard => '${localizations.employee} ${localizations.supportTicket}',
    UserType.siteManagement => '${localizations.sitesManagement} ${localizations.supportTicket}',
    UserType.siteSupervisor => '${localizations.siteSupervisor} ${localizations.supportTicket}',
    _ => localizations.supportTicket,
  };
}

class TicketListView extends StatelessWidget {
  final SupportTicketListArgument? argument;

  const TicketListView({super.key, this.argument});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => TicketListCubit(
        supportRepository: RepositoryProvider.of(context),
        filterUserType: argument?.filterUserType,
        listScope: argument?.listScope,
        adminTickets: argument?.adminTickets ?? false,
      ),
      child: _TicketListView(argument: argument),
    );
  }
}

class _TicketListView extends StatefulWidget {
  final SupportTicketListArgument? argument;

  const _TicketListView({this.argument});

  @override
  State<_TicketListView> createState() => _TicketListViewState();
}

class _TicketListViewState extends State<_TicketListView> {
  late final TextEditingController _searchController;
  late final ValueNotifier<bool> isExportingNotifier;
  var _isFilterDialogOpen = false;

  TicketListCubit get cubit => context.read<TicketListCubit>();

  @override
  void initState() {
    super.initState();
    _searchController = TextEditingController();
    isExportingNotifier = ValueNotifier<bool>(false);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      cubit.getTicketList();
    });
  }

  @override
  void dispose() {
    _searchController.dispose();
    isExportingNotifier.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = AppLocalizations.of(context);
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final argument = widget.argument;
    final filterType = argument?.filterUserType;
    final isManagedCompanyList =
        !(argument?.adminTickets ?? false) &&
        (filterType == UserType.guard.value ||
            filterType == UserType.siteManagement.value ||
            filterType == UserType.siteSupervisor.value);
    final showReviewStatusFilter = userType == UserType.company && isManagedCompanyList;
    final showStatusFilter = true;
    final canCreateTicket =
        (userType == UserType.company && (argument?.adminTickets ?? false)) ||
        (userType == UserType.companyRole && (argument?.adminTickets ?? false)) ||
        (userType == UserType.siteManagement && (argument?.isOwnList ?? false)) ||
        (userType == UserType.siteSupervisor && (argument?.isOwnList ?? false)) ||
        userType == UserType.guard;

    return Scaffold(
      appBar: CustomAppBar(
        title: supportTicketCategoryTitle(localizations, widget.argument, loggedInUserType: userType),
        action: [
          BlocBuilder<TicketListCubit, TicketListState>(
            builder: (context, state) {
              if (state.list.isEmpty) return const SizedBox.shrink();
              return ExportPopupMenuButton(
                isExportingNotifier: isExportingNotifier,
                onSelected: (value) {
                  cubit.exportTicketList(
                    exportType: value,
                    onStart: () {
                      if (mounted) isExportingNotifier.value = true;
                    },
                    onStop: () {
                      if (mounted) isExportingNotifier.value = false;
                    },
                    onSuccess: (filePath) => context.showExportSuccess(filePath),
                  );
                },
              );
            },
          ),
          if (canCreateTicket)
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
          if ({UserType.companyRole}.contains(userType) &&
              isManagedCompanyList &&
              !(rolePermissionList.contains(RolePermissionEnum.supervisorSupportTicketList.key))) {
            return const AccessDeniedView();
          }

          Widget buildTicketListContent() {
            if (ticketList.isEmpty) {
              if (state.isLoading) {
                return ListView.separated(
                  padding: PaddingValue.large,
                  itemCount: 8,
                  physics: const NeverScrollableScrollPhysics(),
                  shrinkWrap: true,
                  itemBuilder: (c, _) => const SupportTicketShimmer(),
                  separatorBuilder: (c, _) => const Gap(Spacing.normal),
                );
              }
              return canCreateTicket
                  ? const NoTicketsView()
                  : Padding(
                      padding: PaddingValue.large,
                      child: EmptyDataView(
                        icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                        title: localizations.noTicketsCreatedYet,
                        description: localizations.whenSomeoneCreatesANewSupportTicketItWillAppear,
                      ),
                    );
            }

            return ListView.separated(
              itemCount: ticketList.length + (state.isLoading ? 1 : 0),
              padding: PaddingValue.normal.copyWith(bottom: Spacing.large),
              separatorBuilder: (c, _) => const Gap(Spacing.normal),
              itemBuilder: (context, index) {
                if (index == ticketList.length) {
                  return const Center(child: LoadingIndicator());
                }
                final ticket = ticketList[index];
                final canViewChat =
                    canShowSupportTicketChat(
                      reviewStatus: ticket.reviewStatus,
                      ticketUserType: ticket.userType,
                      viewer: userType,
                    ) &&
                    !(userType == UserType.companyRole &&
                        !rolePermissionList.contains(RolePermissionEnum.supervisorSupportTicketViewChat.key));
                final canSend = canSendSupportTicketMessage(
                  ticket: ticket,
                  viewer: userType,
                  viewerId: userData?.id,
                  viewerRoleId: userData?.roleId,
                  canSupervisorSend: rolePermissionList.contains(
                    RolePermissionEnum.supervisorSupportTicketSendMessage.key,
                  ),
                );
                final canClose = canCloseSupportTicket(
                  ticket: ticket,
                  viewer: userType,
                  viewerId: userData?.id,
                  canSupervisorClose: rolePermissionList.contains(RolePermissionEnum.supervisorSupportTicketClose.key),
                );
                return _TicketCardView(
                  ticketData: ticket,
                  showReviewStatus: userType == UserType.company && isManagedCompanyList,
                  canApprove:
                      (ticket.canApprove ?? false) &&
                      (userType == UserType.company ||
                          (userType == UserType.companyRole &&
                              rolePermissionList.contains(RolePermissionEnum.supervisorSupportTicketViewChat.key))),
                  canOpenChat: canViewChat,
                  showHistory: {UserType.company, UserType.companyRole, UserType.siteSupervisor, UserType.siteManagement}
                      .contains(userType),
                  onPressed: () {
                    if (!canViewChat) return;
                    context.push(
                      '${context.currentPath}/ticket-conversation',
                      extra: TicketConversationArgument(
                        subject: ticket.subject,
                        status: ticket.status,
                        ticketId: ticket.ticketId,
                        userType: ticket.userType,
                        isChat: canSend,
                        canClose: canClose,
                      ),
                    );
                  },
                  onApprovePressed: () {
                    showApproveTicketDialog(context: context, ticket: ticket, cubit: cubit);
                  },
                  onHistoryPressed: () {
                    showTicketHistoryDialog(context: context, ticket: ticket, cubit: cubit);
                  },
                );
              },
            );
          }

          return SafeArea(
            bottom: true,
            child: PaginationListener(
              onRefresh: (_) => cubit.onRefresh(),
              onScrollToEnd: cubit.scrollToEnd,
              child: Column(
                children: [
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.large).copyWith(top: Spacing.medium),
                    child: SearchTextField(
                      controller: _searchController,
                      hasActiveFilter: cubit.reviewStatusFilter != null || cubit.statusFilter != null,
                      onChanged: cubit.onSearch,
                      onTapFilter: () async {
                        if (_isFilterDialogOpen) return;
                        _isFilterDialogOpen = true;

                        final result = await showSupportTicketFilterDialog(
                          context: context,
                          selectedReviewStatus: cubit.reviewStatusFilter,
                          selectedStatus: cubit.statusFilter,
                          showReviewStatusFilter: showReviewStatusFilter,
                          showStatusFilter: showStatusFilter,
                          onClearFilter: (cubit.reviewStatusFilter != null || cubit.statusFilter != null)
                              ? () => cubit.applyFilter(reviewStatus: null, status: null)
                              : null,
                        );

                        _isFilterDialogOpen = false;

                        if (result != null) {
                          cubit.applyFilter(
                            reviewStatus: result['reviewStatus'] as SupportTicketReviewStatus?,
                            status: result['status'] as SupportTicketType?,
                          );
                        }
                      },
                    ),
                  ),
                  Expanded(child: buildTicketListContent()),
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
  final VoidCallback? onApprovePressed;
  final VoidCallback? onHistoryPressed;
  final bool showReviewStatus;
  final bool canApprove;
  final bool canOpenChat;
  final bool showHistory;

  const _TicketCardView({
    required this.ticketData,
    required this.onPressed,
    this.onApprovePressed,
    this.onHistoryPressed,
    this.showReviewStatus = false,
    this.canApprove = false,
    this.canOpenChat = false,
    this.showHistory = false,
  });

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
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    ticketData.createdAt?.convertUtcToZone(timezone, 'd MMM, yyyy') ?? '',
                    style: theme.textTheme.labelSmall?.copyWith(color: context.colorScheme.onSurface),
                  ),
                  if ({
                    UserType.company,
                    UserType.companyRole,
                    UserType.siteManagement,
                    UserType.siteSupervisor,
                  }.contains(userType)) ...[
                    const Gap(Spacing.small),
                    LinkText(
                      textAlign: TextAlign.start,
                      spans: [
                        TextSpan(
                          text: '${l10n.ticketNo} : ',
                          style: TextStyle(color: context.colorScheme.onPrimaryContainer, fontSize: 12),
                        ),
                        TextSpan(
                          text: ticketData.ticketNo ?? '',
                          style: TextStyle(
                            color: context.colorScheme.onSurface,
                            fontWeight: FontWeight.w500,
                            fontSize: 14,
                          ),
                        ),
                      ],
                    ),
                    const Gap(Spacing.small),
                    if ({UserType.guard, UserType.siteManagement, UserType.siteSupervisor}.contains(ticketUserType)) ...[
                      LinkText(
                        textAlign: TextAlign.start,
                        spans: [
                          TextSpan(
                            text: '${l10n.assignedToLabel} : ',
                            style: TextStyle(color: context.colorScheme.onPrimaryContainer, fontSize: 12),
                          ),
                          TextSpan(
                            text: ticketAssignedToLabel(ticketData, l10n),
                            style: TextStyle(
                              color: context.colorScheme.onSurface,
                              fontWeight: FontWeight.w500,
                              fontSize: 14,
                            ),
                          ),
                        ],
                      ),
                      const Gap(Spacing.small),
                      if (showReviewStatus && ticketData.reviewStatus != null) ...[
                        LinkText(
                          textAlign: TextAlign.start,
                          spans: [
                            TextSpan(
                              text: '${l10n.reviewStatus} : ',
                              style: TextStyle(color: context.colorScheme.onPrimaryContainer, fontSize: 12),
                            ),
                            TextSpan(
                              text: SupportTicketReviewStatus.values
                                  .firstWhere((element) => element.value == ticketData.reviewStatus)
                                  .getLocalizedValue()
                                  .capitalize,
                              style: TextStyle(
                                color: SupportTicketReviewStatus.values
                                    .firstWhere((element) => element.value == ticketData.reviewStatus)
                                    .color,
                                fontWeight: FontWeight.w700,
                                fontSize: 14,
                              ),
                            ),
                          ],
                        ),
                        const Gap(Spacing.small),
                      ],
                    ],
                    if ({
                      UserType.guard,
                      UserType.companyRole,
                      UserType.siteManagement,
                      UserType.siteSupervisor,
                    }.contains(ticketUserType)) ...[
                      LinkText(
                        textAlign: TextAlign.start,
                        spans: [
                          TextSpan(
                            text:
                                '${l10n.createdBy({UserType.guard}.contains(ticketUserType)
                                    ? l10n.employee
                                    : {UserType.siteManagement}.contains(ticketUserType)
                                    ? l10n.sitesManagement
                                    : {UserType.siteSupervisor}.contains(ticketUserType)
                                    ? l10n.siteSupervisor
                                    : l10n.supervisor)} : ',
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
              const Gap(Spacing.medium),
              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  if (canApprove || showHistory || canOpenChat) ...[
                    if (canApprove) ...[
                      InkWell(
                        onTap: onApprovePressed,
                        child: Container(
                          margin: PaddingValue.xSmall,
                          padding: PaddingValue.xSmall,
                          decoration: BoxDecoration(
                            color: StatusColor.of(context).success.withValues(alpha: 0.2),
                            borderRadius: ShapeBorderRadius.xSmall,
                          ),
                          child: Icon(Icons.check_circle_outline_rounded, color: StatusColor.of(context).success),
                        ),
                      ),
                    ],
                    if (showHistory) ...[
                      InkWell(
                        onTap: onHistoryPressed,
                        child: Container(
                          margin: PaddingValue.xSmall,
                          padding: PaddingValue.xSmall,
                          decoration: BoxDecoration(
                            color: context.colorScheme.onSurface.withValues(alpha: 0.08),
                            borderRadius: ShapeBorderRadius.xSmall,
                          ),
                          child: Icon(Icons.history, color: context.colorScheme.onSurface),
                        ),
                      ),
                    ],
                    if (canOpenChat) ...[
                      InkWell(
                        onTap: onPressed,
                        child: Container(
                          margin: PaddingValue.xSmall,
                          padding: PaddingValue.xSmall,
                          decoration: BoxDecoration(
                            color: context.colorScheme.primary.withValues(alpha: 0.1),
                            borderRadius: ShapeBorderRadius.xSmall,
                          ),
                          child: Icon(Icons.wechat_outlined, color: context.colorScheme.primary),
                        ),
                      ),
                    ],
                  ],
                  const Gap(Spacing.small),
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
