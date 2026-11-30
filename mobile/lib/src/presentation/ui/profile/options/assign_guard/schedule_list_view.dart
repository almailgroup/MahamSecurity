import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/logic/schedule_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/logic/schedule_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/logic/schedule_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class ScheduleListScreen extends StatefulWidget {
  const ScheduleListScreen({super.key, this.initialSite});

  final SiteData? initialSite;

  @override
  State<ScheduleListScreen> createState() => _ScheduleListScreenGateState();
}

class _ScheduleListScreenGateState extends State<ScheduleListScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final userType = context.read<UserProfileBloc>().state.data?.userType;
      if (userType != UserType.companyRole.value) return;
      context.read<UserProfileBloc>().add(const GetRolePermission());
    });
  }

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>(
      (value) => value.state.rolePermissionList,
    );
    final loggedInType = UserType.fromValue(userData?.userType);
    final canViewList =
        loggedInType != UserType.companyRole ||
        rolePermissionList.contains(RolePermissionEnum.schedulingList.key);
    if (!canViewList) {
      return Scaffold(
        appBar: CustomAppBar(title: context.localizations.scheduleList),
        body: const SafeArea(top: false, child: AccessDeniedView()),
      );
    }

    final shouldFetchSiteList = loggedInType?.showsSiteFilterInLists ?? false;
    final showWorkforceTabs =
        loggedInType == UserType.company ||
        loggedInType == UserType.companyRole ||
        loggedInType == UserType.siteManagement;

    return BlocProvider(
      create: (context) {
        final bloc = ScheduleListBloc(
          const ScheduleListState(),
          companyRepository: RepositoryProvider.of(context),
          guardRepository: RepositoryProvider.of(context),
          siteSupervisorRepository: RepositoryProvider.of(context),
          userRepository: RepositoryProvider.of(context),
          loadingHandler: LoadingDialogHandler(context: context),
          initialSite: widget.initialSite,
          filterByAssigneeType: showWorkforceTabs,
        );
        if (shouldFetchSiteList) {
          bloc.add(const GetSiteList());
        }
        bloc.add(const GetGuardList());
        if (showWorkforceTabs) {
          bloc.add(const GetSiteSupervisorFilterList());
        }
        return bloc;
      },
      child: const _ScheduleListScreen(),
    );
  }
}

class _ScheduleListScreen extends StatefulWidget {
  const _ScheduleListScreen();

  @override
  State<_ScheduleListScreen> createState() => _ScheduleListScreenState();
}

class _ScheduleListScreenState extends State<_ScheduleListScreen> {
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
    final list = context.select<ScheduleListBloc, List<ScheduleResponseData>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final bloc = context.read<ScheduleListBloc>();
    final isSupervisor = {UserType.companyRole}.contains(userType);
    final isSiteUser = userType == UserType.siteSupervisor;
    final canManageSchedules = !isSiteUser;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.schedulingList.key);
    final canUpdatePermission =
        canManageSchedules &&
        (isSupervisor ? rolePermissionList.contains(RolePermissionEnum.schedulingUpdate.key) : true);
    final showWorkforceTabs = bloc.filterByAssigneeType;
    final loading = context.select<ScheduleListBloc, bool>((value) => value.state.loading);
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();

    Widget buildBody() {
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
              if (showWorkforceTabs)
                Padding(
                  padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.small, Spacing.large, 0),
                  child: FillTabBar(
                    onTap: (index) {
                      final assigneeUserType = index == 1 ? UserType.siteSupervisor.value : UserType.guard.value;
                      bloc.add(ChangeScheduleWorkforceTab(assigneeUserType));
                    },
                    tabs: [
                      Tab(text: localizations.employees),
                      Tab(text: localizations.siteSupervisors),
                    ],
                  ),
                ),
              if (canUpdatePermission)
                Padding(
                  padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.small, Spacing.large, 0),
                  child: Align(
                    alignment: AlignmentDirectional.centerEnd,
                    child: OutlinedButton(
                      onPressed: () => _openChangePeriod(context),
                      child: Text(localizations.changePeriod),
                    ),
                  ),
                ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
                child: BlocSelector<ScheduleListBloc, PaginationListState<ScheduleResponseData>, bool>(
                  selector: (_) => bloc.isFilterApplied,
                  builder: (context, isFilterApplied) {
                    return SearchTextField(
                      controller: _searchController,
                      hasActiveFilter: isFilterApplied,
                      onChanged: (value) => bloc.add(SearchScheduleList(value)),
                      onTapFilter: () async {
                        final filteringSiteSupervisors = bloc.assigneeUserType == UserType.siteSupervisor.value;
                        FilterScheduleResult? result = await showFilterScheduleDialog(
                          context: context,
                          selectStatus: bloc.selectStatus?.getLocalizedValue(),
                          selectSite: bloc.selectSite,
                          selectGuard: bloc.selectGuard,
                          siteList: bloc.siteList ?? [],
                          guardList: filteringSiteSupervisors ? bloc.siteSupervisorFilterList : (bloc.guardList ?? []),
                          filterSiteSupervisors: filteringSiteSupervisors,
                          supervisorSiteIds: filteringSiteSupervisors ? bloc.siteSupervisorSiteIds : const {},
                          fromDate: bloc.fromDate,
                          toDate: bloc.toDate,
                          joinDate: joinDate,
                          hasAppliedFilters: isFilterApplied,
                          showSiteFilter: bloc.initialSite == null && (userType?.showsSiteFilterInLists ?? false),
                        );
                        if (result == null) return;
                        if (result.reset) {
                          bloc.add(const ClearScheduleFilters());
                          return;
                        }
                        bloc.add(
                          OnApplyFilterEvent(
                            selectStatus: result.selectStatus,
                            selectSite: result.selectSite,
                            selectGuard: result.selectGuard,
                            fromDate: result.fromDate,
                            toDate: result.toDate,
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
                    if (loading && list.isEmpty) {
                      return _buildLoadingShimmerList();
                    } else if (list.isEmpty) {
                      return _buildEmptyPlaceholder(localizations, canManageSchedules);
                    } else {
                      return Scrollbar(
                        child: CustomScrollView(
                          slivers: [
                            SliverGuardList(
                              itemCount: list.length,
                              itemBuilder: (context, index) {
                                final item = list[index];
                                final todayDate = getTimezoneCurrentDate(timezone);
                                final todayYmd = companyTodayYmd(timezone);
                                final fromYmd = scheduleDateYmd(item.fromDate, timezone);
                                final toYmd = scheduleDateYmd(item.toDate, timezone);

                                // Same rule as web: edit only when the company-timezone end date is after today.
                                final canEditDate = toYmd != null && toYmd.compareTo(todayYmd) > 0;

                                final canDeletePermission =
                                    canManageSchedules &&
                                    (isSupervisor
                                        ? rolePermissionList.contains(RolePermissionEnum.schedulingDelete.key)
                                        : true);

                                final showEdit =
                                    canEditDate && item.isCancel == CancelStatus.active.value && canUpdatePermission;
                                final showDelete =
                                    fromYmd != null && fromYmd.compareTo(todayYmd) > 0 && canDeletePermission;
                                final showCancel =
                                    canDeletePermission &&
                                    toYmd != null &&
                                    toYmd.compareTo(todayYmd) > 0 &&
                                    item.isCancel == CancelStatus.active.value &&
                                    item.guard?.isDeleted == 0 &&
                                    item.shift?.isDeleted == 0 &&
                                    item.site?.isDeleted == 0;
                                final earliestChangeYmd = changePeriodMinYmd(
                                  todayYmd: todayYmd,
                                  scheduleFromYmd: fromYmd,
                                  shiftStartTime: item.shift?.startTime,
                                  nowInCompanyZone: todayDate,
                                );
                                final showChangePeriod =
                                    canUpdatePermission &&
                                    toYmd != null &&
                                    earliestChangeYmd.compareTo(toYmd) <= 0 &&
                                    item.isCancel == CancelStatus.active.value &&
                                    item.guard?.isDeleted == 0 &&
                                    item.shift?.isDeleted == 0 &&
                                    item.site?.isDeleted == 0;

                                return ScheduleItemView(
                                  showDeleteButton: showDelete,
                                  showEditButton: showEdit,
                                  showCancelButton: showCancel,
                                  showChangePeriodButton: showChangePeriod,
                                  data: item,
                                  onTapChangePeriod: () {
                                    if (fromYmd == null ||
                                        toYmd == null ||
                                        (item.assigneeId ?? item.guard?.id) == null) {
                                      return;
                                    }
                                    final earliest = changePeriodMinYmd(
                                      todayYmd: companyTodayYmd(timezone),
                                      scheduleFromYmd: fromYmd,
                                      shiftStartTime: item.shift?.startTime,
                                      nowInCompanyZone: getTimezoneCurrentDate(timezone),
                                    );
                                    if (earliest.compareTo(toYmd) > 0) {
                                      showErrorMessage(
                                        context: context,
                                        content: localizations.cannotChangeStartedScheduling,
                                      );
                                      return;
                                    }
                                    _openChangePeriod(
                                      context,
                                      args: ChangeSchedulePeriodArgs(
                                        schedulingId: item.id,
                                        assigneeId: item.assigneeId ?? item.guard?.id,
                                        assigneeName: item.guard?.name,
                                        siteId: item.site?.id,
                                        siteName: item.site?.name,
                                        assigneeUserType: item.assigneeUserType ?? UserType.guard.value,
                                        scheduleFromDate: fromYmd,
                                        scheduleToDate: toYmd,
                                        shiftStartTime: item.shift?.startTime,
                                        lockedToSchedule: true,
                                      ),
                                    );
                                  },
                                  onTapCancel: () {
                                    if (item.isCancel != CancelStatus.active.value) {
                                      showErrorMessage(
                                        context: context,
                                        content: localizations.cannotReactivateCancelledScheduling,
                                      );
                                      return;
                                    }
                                    onCancelSchedule(
                                      context,
                                      status: CancelStatus.active,
                                      onTap: () {
                                        context.pop();
                                        context.read<ScheduleListBloc>().add(
                                          CancelScheduleList(
                                            item.id.toString(),
                                            () => showSuccessMessage(
                                              context: context,
                                              content: localizations.cancelScheduleSuccessfully,
                                            ),
                                          ),
                                        );
                                      },
                                    );
                                  },
                                  onTapDelete: () {
                                    onDeleteSchedule(
                                      context,
                                      onTap: () {
                                        context.pop();
                                        context.read<ScheduleListBloc>().add(
                                          DeleteScheduleList(
                                            item.id.toString(),
                                            () => showSuccessMessage(
                                              context: context,
                                              content: localizations.deleteScheduleSuccessfully,
                                            ),
                                          ),
                                        );
                                      },
                                    );
                                  },
                                  onTapEdit: () async {
                                    if (toYmd == null || toYmd.compareTo(todayYmd) <= 0) {
                                      return showErrorMessage(
                                        context: context,
                                        content: localizations.youCannotEditRunningOrPastSchedules,
                                      );
                                    }

                                    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
                                    final timezone = commonRepository.getCompanyTimeZone();

                                    DateTimeResult shiftDateTime = await convertCompanyTimeZoneToLocalTimeZone(
                                      timezone,
                                      timezone,
                                      item.fromDate ?? getTimezoneCurrentDate(timezone),
                                      item.toDate ?? getTimezoneCurrentDate(timezone),
                                      item.shift?.startTime ?? '',
                                      item.shift?.endTime ?? '',
                                    );

                                    if (!context.mounted) return;
                                    context
                                        .push(
                                          '${context.currentPath}/assign-guard',
                                          extra: ScheduleResponseData(
                                            id: list[index].id,
                                            moduleType: FormActionType.edit.value,
                                            site: list[index].site,
                                            shift: list[index].shift,
                                            guard: list[index].guard,
                                            assigneeId: list[index].assigneeId ?? list[index].guard?.id,
                                            assigneeUserType: list[index].assigneeUserType,
                                            fromDate: shiftDateTime.startDateTime,
                                            toDate: shiftDateTime.endDateTime,
                                            instructions: list[index].instructions,
                                          ),
                                        )
                                        .then((value) {
                                          if (value == true && context.mounted) {
                                            context.read<ScheduleListBloc>().add(const RefreshPaginationList());
                                          }
                                        });
                                  },
                                );
                              },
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

    final page = Scaffold(
      appBar: CustomAppBar(title: localizations.scheduleList),
      body: SafeArea(top: false, child: buildBody()),
      floatingActionButton:
          !canManageSchedules ||
              (isSupervisor &&
                  (!(rolePermissionList.contains(RolePermissionEnum.schedulingAdd.key)) ||
                      !(rolePermissionList.contains(RolePermissionEnum.schedulingList.key))))
          ? null
          : CommonFloatingButton(
              onPressed: () => context
                  .push(
                    '${context.currentPath}/assign-guard',
                    extra: ScheduleResponseData(moduleType: FormActionType.add.value),
                  )
                  .then((value) {
                    if (value == true && context.mounted) {
                      context.read<ScheduleListBloc>().add(const RefreshPaginationList());
                    }
                  }),
            ),
    );
    if (!showWorkforceTabs) return page;
    return DefaultTabController(length: 2, child: page);
  }

  Future<void> _openChangePeriod(BuildContext context, {ChangeSchedulePeriodArgs? args}) async {
    final bloc = context.read<ScheduleListBloc>();
    final result = await showDialog<bool>(
      context: context,
      useRootNavigator: false,
      builder: (dialogContext) => ChangeSchedulePeriodView(
        args: args ?? ChangeSchedulePeriodArgs(assigneeUserType: bloc.assigneeUserType),
        peopleListPath: '${context.currentPath}/change-period/common-list',
      ),
    );
    if (result == true && context.mounted) {
      bloc.add(const RefreshPaginationList());
    }
  }

  Widget _buildLoadingShimmerList() {
    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      itemCount: 10,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (c, _) => const ScheduleItemShimmer(),
      separatorBuilder: (c, _) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n, bool canManage) {
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
      title: l10n.noScheduleListFound,
      description: canManage ? l10n.noScheduleDesc : null,
    );
  }

  Widget _buildBottomLoader(List<ScheduleResponseData> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<ScheduleListBloc, bool>((value) => value.state.reachAtEnd);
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
