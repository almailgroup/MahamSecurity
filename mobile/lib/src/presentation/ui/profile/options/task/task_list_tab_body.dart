import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/logic/task_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/logic/task_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/tasks/logic/tasks_bloc.dart';
import 'package:security_saas/src/utils/enum.dart';

class TaskListTabBody<T extends TaskListBloc> extends StatefulWidget {
  const TaskListTabBody({super.key});

  @override
  State<TaskListTabBody<T>> createState() => _TaskListTabBodyState<T>();
}

class _TaskListTabBodyState<T extends TaskListBloc> extends State<TaskListTabBody<T>> {
  late final TextEditingController _searchController;
  late DateTime joinDate;
  final userData = DependencyHelper.instance<LocalStorageService>().userData;

  @override
  void initState() {
    _searchController = TextEditingController();
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();
    joinDate = DateTime.parse(userData?.createdAt?.convertUtcToZone(timezone, 'yyyy-MM-dd') ?? '');
    super.initState();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<T, List<TaskResponseData>>((value) => value.state.data);
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final bloc = context.read<T>();
    final isSupervisor = {UserType.companyRole}.contains(userType);
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.taskMainList.key);
    final loading = context.select<T, bool>((value) => value.state.loading);

    if (!canView) {
      return const AccessDeniedView();
    }
    return RefreshIndicator(
      displacement: mediaQueryPadding.top + Spacing.small,
      onRefresh: () {
        bloc.add(const RefreshPaginationList());
        return Future.value();
      },
      child: LoadMoreListener(
        onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
              child: BlocSelector<T, PaginationListState<TaskResponseData>, bool>(
                selector: (state) => bloc.isFilterApplied,
                builder: (context, isFilterApplied) {
                  return SearchTextField(
                    controller: _searchController,
                    hasActiveFilter: isFilterApplied,
                    onChanged: (value) => bloc.add(SearchTaskList(value)),
                    onTapFilter: () async {
                      final l10n = context.localizations;
                      
                      String? currentUserTypeLabel;
                      if (bloc.selectUserType == UserType.guard.value) {
                        currentUserTypeLabel = l10n.employee;
                      } else if (bloc.selectUserType == UserType.siteSupervisor.value) {
                        currentUserTypeLabel = l10n.site;
                      }
                      
                      String? currentActiveStatusLabel;
                      if (bloc.selectStatus == ActiveStatus.active.value) currentActiveStatusLabel = l10n.active;
                      if (bloc.selectStatus == ActiveStatus.inactive.value) currentActiveStatusLabel = l10n.inactive;
                      
                      String? currentApprovalStatusLabel;
                      if (bloc.selectPendingApproval == TaskApprovalStatus.pending.value) currentApprovalStatusLabel = l10n.pending;
                      
                      if (bloc.siteList == null) {
                        try {
                          final companyRepo = RepositoryProvider.of<CompanyRepository>(context);
                          bloc.siteList = await companyRepo.getSiteList(limit: 0, page: 0);
                        } catch (e) {
                          bloc.siteList = [];
                        }
                      }
                      
                      final siteList = bloc.siteList ?? [];
                      if (bloc.filterSiteId != null) {
                      }
                      if (!context.mounted) return;
                      
                      final result = await showFilterTaskDialog(
                        context: context,
                        selectGuard: bloc.selectGuard,
                        guardList: bloc.guardList ?? [],
                        fromDateController: TextEditingController(
                          text: CommonDateFilterField.toDisplayDate(bloc.startDate),
                        ),
                        toDateController: TextEditingController(
                          text: CommonDateFilterField.toDisplayDate(bloc.endDate),
                        ),
                        joinDate: joinDate,
                        isGuard: false,
                        selectType: bloc.selectType.getLocalizedValue().toLowerCase().capitalize,
                        selectUserType: currentUserTypeLabel,
                        showUserRoleFilter: bloc.defaultUserType == null && (userType?.showsTaskAssigneeTypeFilter ?? false),
                        showSelectEmployeeFilter: bloc.selectUserType != UserType.siteSupervisor.value,
                        showActiveStatusFilter: true,
                        showApprovalStatusFilter: true,
                        showSiteFilter: userType != UserType.siteManagement &&
                            !(bloc is EmployeeTaskListBloc && bloc.isSiteRole) &&
                            bloc.initialSite == null,
                        siteList: siteList,
                        selectActiveStatus: currentActiveStatusLabel,
                        selectApprovalStatus: currentApprovalStatusLabel,
                        selectSite: siteList.firstWhereOrNull((e) => e.id == bloc.filterSiteId),
                        onClearFilter: isFilterApplied
                            ? () => context.read<T>().add(const ClearTaskFilters())
                            : null,
                      );
                      if (result == null) return;
                      bloc.add(
                        OnApplyFilterEvent(
                          selectType: result['selectType'] as String?,
                          selectGuard: (result['selectGuard'] as GuardResponseData?)?.nameWithEmail,
                          startDate: result['fromDate'] as String?,
                          endDate: result['toDate'] as String?,
                          selectUserType: result['userType'] as String?,
                          selectStatus: result['selectStatus'] as int?,
                          pendingApproval: result['pendingApproval'] as int?,
                          selectSite: result['selectSite'] as String?,
                        ),
                      );
                    },
                  );
                },
              ),
            ),
            Expanded(
              child: Builder(
                builder: (_) {
                  if (loading) {
                    return _buildLoadingShimmerList();
                  } else if (list.isEmpty) {
                    return _buildEmptyPlaceholder(localizations);
                  } else {
                    return Scrollbar(
                      child: CustomScrollView(
                        slivers: [
                          SliverTaskList(
                            itemCount: list.length,
                            itemBuilder: (context, index) => TaskListItemView(
                              data: list[index],
                              showDeleteButton: !(list[index].hasStartedScheduledTasks ?? false) &&
                                  list[index].isCreatedByUser(userData?.id) &&
                                  (isSupervisor
                                      ? rolePermissionList.contains(RolePermissionEnum.taskMainDelete.key)
                                      : true),
                              showEditButton: !(list[index].type == TaskType.oneTime && (list[index].hasStartedScheduledTasks ?? false)) &&
                                  list[index].canManageAsCreator(userData?.id) &&
                                  (isSupervisor
                                      ? (rolePermissionList.contains(RolePermissionEnum.taskMainUpdate.key))
                                      : true),
                              onEditTap: () => context
                                  .push(
                                    '${context.currentPath}/add-task',
                                    extra: list[index].copyWith(moduleType: FormActionType.edit.value),
                                  )
                                  .then((value) {
                                    if (value == true && context.mounted) {
                                      context.read<TasksBloc>().add(const RefreshPaginationList());
                                      context.read<EmployeeTaskListBloc>().add(const RefreshPaginationList());
                                    }
                                  }),
                              onDeleteTap: () => onDeleteTask(
                                context,
                                onTap: () {
                                  context.read<T>().add(
                                    DeleteTaskList(list[index].id ?? '', () {
                                      showSuccessMessage(
                                        context: context,
                                        content: localizations.taskDeletedSuccessfully,
                                      );
                                    }),
                                  );
                                  context.pop();
                                },
                              ),
                            ),
                          ),
                          _buildBottomLoader(list),
                          SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                        ],
                      ),
                    );
                  }
                },
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildLoadingShimmerList() {
    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      itemCount: 10,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (c, _) => const TaskListItemShimmer(),
      separatorBuilder: (c, _) => const Gap(Spacing.normal),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n) {
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
      title: l10n.noTaskListFound,
      description: l10n.addTaskDesc,
    );
  }

  Widget _buildBottomLoader(List<TaskResponseData> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<T, bool>((value) => value.state.reachAtEnd);
        final showLoaderMore = !reachAtEnd && list.isNotEmpty;
        return SliverVisibility(
          visible: showLoaderMore,
          sliver: const SliverMainAxisGroup(
            slivers: [
              SliverPadding(
                padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                sliver: SliverToBoxAdapter(child: LoadingIndicator(size: 30)),
              ),
            ],
          ),
        );
      },
    );
  }
}
