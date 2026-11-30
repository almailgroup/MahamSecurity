import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/penalty_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/dashboard_summary/dashboard_summary.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/task_penalty_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/task_penalty_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/task_penalty_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/revoke_penalty_dialog.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/task_penalty_filter_dialog.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/task_penalty_list_item.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_details/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class TaskPenaltyListScreen extends StatelessWidget {
  const TaskPenaltyListScreen({super.key, this.embedded = false});

  final bool embedded;

  @override
  Widget build(BuildContext context) {
    final content = const _TaskPenaltyListView();

    if (embedded) {
      return content;
    }

    return BlocProvider(
      create: (context) => TaskPenaltyListBloc(
        const TaskPenaltyListState(),
        repository: RepositoryProvider.of<PenaltyRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: content,
    );
  }
}

class _TaskPenaltyListView extends StatefulWidget {
  const _TaskPenaltyListView();

  @override
  State<_TaskPenaltyListView> createState() => _TaskPenaltyListViewState();
}

class _TaskPenaltyListViewState extends State<_TaskPenaltyListView> {
  late final TextEditingController _searchController;

  bool get _embedded {
    final provider = context.findAncestorWidgetOfExactType<TaskPenaltyListScreen>();
    return provider?.embedded ?? false;
  }

  @override
  void initState() {
    super.initState();
    _searchController = TextEditingController();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _onRevoke(TaskPenaltyModel item) async {
    final result = await showRevokePenaltyDialog(context: context);
    if (result == null || !mounted) return;

    final success = await context.read<TaskPenaltyListBloc>().revokeItem(
      scheduledTaskId: item.id,
      revokeReason: result.revokeReason,
    );
    if (!mounted || !success) return;
    showSuccessMessage(context: context, content: context.localizations.penaltyRevokedSuccessfully);
    context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
  }

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final bloc = context.read<TaskPenaltyListBloc>();
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final l10n = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = userType == UserType.companyRole;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.penaltyList.key);
    final canRevoke = canReviewPenalties(userType, rolePermissionList);
    final showWorkforceTabs =
        !_embedded &&
        (userType == UserType.company ||
            userType == UserType.companyRole ||
            userType == UserType.siteManagement ||
            userType == UserType.subAdmin ||
            userType == UserType.siteSupervisor);

    if (!canView) {
      return _embedded
          ? const AccessDeniedView()
          : Scaffold(appBar: CustomAppBar(title: l10n.taskPenalties), body: const AccessDeniedView());
    }

    final body = SafeArea(
      top: false,
      child: Column(
        children: [
          if (showWorkforceTabs)
            Padding(
              padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.small, Spacing.large, 0),
              child: FillTabBar(
                onTap: (index) {
                  final assigneeUserType = index == 1 ? UserType.siteSupervisor.value : UserType.guard.value;
                  bloc.applyAssigneeUserType(assigneeUserType);
                },
                tabs: [
                  Tab(text: l10n.employees),
                  Tab(text: l10n.siteSupervisors),
                ],
              ),
            ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
            child: BlocSelector<TaskPenaltyListBloc, TaskPenaltyListState, bool>(
              selector: (_) => bloc.isFilterApplied,
              builder: (context, isFilterApplied) {
                return SearchTextField(
                  controller: _searchController,
                  hasActiveFilter: bloc.filtersLocked ? false : isFilterApplied,
                  onChanged: (value) => bloc.add(SearchTaskPenaltyList(value)),
                  onTapFilter: bloc.filtersLocked ? null : () async {
                    final result = await showTaskPenaltyFilterDialog(
                      context: context,
                      selectedDecision: bloc.decisionFilter,
                      startDateController: TextEditingController(
                        text: CommonDateFilterField.toDisplayDate(bloc.startDateFilter),
                      ),
                      endDateController: TextEditingController(
                        text: CommonDateFilterField.toDisplayDate(bloc.endDateFilter),
                      ),
                      onClearFilter: isFilterApplied
                          ? () => bloc.add(const ClearTaskPenaltyFilters())
                          : null,
                    );
                    if (result != null) {
                      bloc.add(
                        ApplyTaskPenaltyFilter(
                          decision: result['decision'] as int?,
                          startDate: result['startDate'] as String?,
                          endDate: result['endDate'] as String?,
                        ),
                      );
                    }
                  },
                );
              },
            ),
          ),
          Expanded(
            child: BlocBuilder<TaskPenaltyListBloc, TaskPenaltyListState>(
              builder: (context, state) {
                final loading = state.loading;
                final list = state.data;
                final error = state.error;

                if (error != null && list.isEmpty && !loading) {
                  return SafeArea(
                    child: Center(
                      child: DataErrorView(
                        error: error,
                        onRetry: () => bloc.add(const RefreshPaginationList()),
                      ),
                    ),
                  );
                }

                if (!loading && list.isEmpty) {
                  return Center(
                    child: EmptyDataView(
                      icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
                      title: l10n.noTaskPenaltiesFound,
                    ),
                  );
                }

                if (loading && list.isEmpty) {
                  return ListView.separated(
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                    itemCount: 10,
                    physics: const NeverScrollableScrollPhysics(),
                    shrinkWrap: true,
                    itemBuilder: (c, _) => const TaskPenaltyListItemShimmer(),
                    separatorBuilder: (c, _) => const Gap(Spacing.large),
                  );
                }

                return RefreshIndicator(
                  displacement: mediaQueryPadding.top + Spacing.small,
                  onRefresh: () {
                    bloc.add(const RefreshPaginationList());
                    return Future.value();
                  },
                  child: LoadMoreListener(
                    onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
                    child: CustomScrollView(
                      slivers: [
                        SliverPadding(
                          padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                          sliver: SliverList.separated(
                            itemCount: list.length,
                            separatorBuilder: (context, index) => const Gap(Spacing.medium),
                            itemBuilder: (context, index) {
                              final item = list[index];
                              return TaskPenaltyListItem(
                                item: item,
                                timezone: timezone,
                                onTap: () => _openTask(item),
                                onRevoke: canRevoke && item.isPenaltyApplied ? () => _onRevoke(item) : null,
                              );
                            },
                          ),
                        ),
                        if (!state.reachAtEnd && list.isNotEmpty)
                          const SliverPadding(
                            padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                            sliver: SliverToBoxAdapter(child: LoadingIndicator(size: 30)),
                          ),
                        SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );

    if (_embedded) {
      return body;
    }

    final page = Scaffold(
      appBar: CustomAppBar(
        title: l10n.taskPenalties,
        action: [
          BlocBuilder<TaskPenaltyListBloc, TaskPenaltyListState>(
            builder: (context, state) {
              if (!bloc.isFilterApplied) {
                return const SizedBox.shrink();
              }
              return TextButton(
                onPressed: () => bloc.add(const ClearTaskPenaltyFilters()),
                child: Text(
                  l10n.clearFilters,
                  style: context.textTheme.labelLarge?.copyWith(
                    color: context.textTheme.titleSmall?.color ?? context.colorScheme.onSurface,
                    fontWeight: FontWeight.w400,
                    decoration: TextDecoration.underline,
                    decorationStyle: TextDecorationStyle.dotted,
                  ),
                ),
              );
            },
          ),
        ],
      ),
      body: body,
    );
    if (!showWorkforceTabs) return page;
    return DefaultTabController(length: 2, child: page);
  }

  void _openTask(TaskPenaltyModel item) {
    final taskId = item.task?.id;
    if (taskId == null || taskId.isEmpty) return;
    final segments = GoRouterState.of(context).uri.pathSegments.where((segment) => segment != 'task-penalties');
    final parent = segments.isEmpty ? '' : '/${segments.join('/')}';
    context.push('$parent/task-list/task-details', extra: TaskDetailsArgs(id: taskId));
  }
}
