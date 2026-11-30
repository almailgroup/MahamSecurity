import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/incident_report_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/dashboard_summary/dashboard_summary.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_event.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/incident_report/logic/incident_report_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/incident_report/logic/incident_report_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/incident_report/logic/incident_report_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/incident_report/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../../data/model/dashboard_summary_model.dart';

class IncidentReportListScreen extends StatelessWidget {
  const IncidentReportListScreen({super.key, this.initialSite});

  final SiteData? initialSite;

  @override
  Widget build(BuildContext context) {
    final userData = RepositoryProvider.of<UserRepository>(context).getCurrentUser();
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isCompany = userType == UserType.company;
    final isSupervisor = userType == UserType.companyRole;
    final isSiteUser = userType == UserType.siteSupervisor;

    return BlocProvider(
      create: (context) {
        final bloc = IncidentReportListBloc(
          const IncidentReportListState(),
          taskRepository: RepositoryProvider.of(context),
          userRepository: RepositoryProvider.of(context),
          companyRepository: RepositoryProvider.of(context),
          guardRepository: RepositoryProvider.of(context),
          loadingHandler: LoadingDialogHandler(context: context),
          initialSite: initialSite,
        );
        if (isCompany || isSupervisor) {
          bloc.add(const GetIncidentReportSiteList());
          bloc.add(const GetIncidentReportGuardList());
        } else if (isSiteUser) {
          bloc.add(const GetIncidentReportGuardList());
        }
        return bloc;
      },
      child: const _IncidentReportListView(),
    );
  }
}

class _IncidentReportListView extends StatefulWidget {
  const _IncidentReportListView();

  @override
  State<_IncidentReportListView> createState() => _IncidentReportListViewState();
}

class _IncidentReportListViewState extends State<_IncidentReportListView> {
  late final TextEditingController _searchController;
  late final ValueNotifier<bool> _isExportingNotifier;

  @override
  void initState() {
    _searchController = TextEditingController();
    _isExportingNotifier = ValueNotifier(false);
    super.initState();
    final userType = context.read<UserProfileBloc>().state.data?.userType;
    if (userType == UserType.companyRole.value) {
      context.read<UserProfileBloc>().add(const GetRolePermission());
    }
  }

  @override
  void dispose() {
    _searchController.dispose();
    _isExportingNotifier.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<IncidentReportListBloc, List<IncidentReportResponseData>>((value) => value.state.data);
    final bloc = context.read<IncidentReportListBloc>();
    final loading = context.select<IncidentReportListBloc, bool>((value) => value.state.loading);
    final error = context.select<IncidentReportListBloc, Object?>((value) => value.state.error);
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final dashboardSummary = context.select<DashboardSummaryBloc, DashboardSummaryModel?>((bloc) => bloc.state.summary);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isGuard = userType == UserType.guard;
    final isSiteUser = userType == UserType.siteSupervisor;
    final isCompany = userType == UserType.company;
    final isSupervisor = userType == UserType.companyRole;
    final showsTypeTabs = userType?.showsIncidentReportTypeTabs ?? false;
    final isCompanyView = isCompany || isSupervisor;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.incidentReportList.key);
    final canAddEditResponse =
        isCompany ||
        isSiteUser ||
        (isSupervisor && rolePermissionList.contains(RolePermissionEnum.incidentReportAddEditResponse.key));
    final canAssignIncident =
        isCompany || (isSupervisor && rolePermissionList.contains(RolePermissionEnum.incidentReportAssign.key));
    final canViewHistory =
        isCompany ||
        (isSupervisor && rolePermissionList.contains(RolePermissionEnum.incidentReportHistory.key));
    final selectedReportType = bloc.effectiveReportType;
    final isEmployeeReport = selectedReportType == UserType.guard.value;
    final showSiteFilter =
        (userType?.showsSiteFilterInLists ?? false) && !isEmployeeReport && bloc.initialSite == null;
    final showGuardFilter = isEmployeeReport;
    final showSearchAndFilter = isCompanyView || isSiteUser;

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: l10n.incidentReportList),
        body: const AccessDeniedView(),
      );
    }

    Widget buildBody() {
      if (loading && list.isEmpty) {
        return ListView.separated(
          physics: const AlwaysScrollableScrollPhysics(),
          separatorBuilder: (context, index) => const Gap(Spacing.large),
          padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.large, Spacing.normal),
          itemCount: 8,
          shrinkWrap: true,
          itemBuilder: (_, _) => const IncidentReportListItemShimmer(),
        );
      }

      if (error != null && list.isEmpty) {
        return EmptyDataView(
          icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
          title: l10n.incidentReportLoadError,
          description: l10n.pleaseTryAgainLater,
        );
      }

      if (list.isEmpty) {
        return EmptyDataView(
          icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
          title: l10n.noIncidentReportsFound,
          description: isCompanyView
              ? l10n.incidentReportsWillBeDisplayedOnceTheyAreGeneratedBy
              : (isSiteUser && selectedReportType == UserType.guard.value)
              ? l10n.incidentReportsEmptyViewDesc
              : l10n.noIncidentReportsFoundDesc,
        );
      }

      return Scrollbar(
        child: CustomScrollView(
          slivers: [
            SliverIncidentReportList(
              itemCount: list.length,
              itemBuilder: (context, index) => IncidentReportListItemView(
                data: list[index],
                showEditDelete: isGuard || (isSiteUser && selectedReportType == UserType.siteSupervisor.value),
                showCompanyResponseAction: canAddEditResponse,
                showAssignAction: canAssignIncident,
                isSiteReportList: selectedReportType != UserType.guard.value,
                showHistoryAction: canViewHistory || (isSiteUser && isEmployeeReport),
                showOnlyCompanyStatus:
                    (isCompany || isSupervisor) && selectedReportType == UserType.siteManagement.value,
                onViewDetails: () => context.push(
                  '${context.currentPath}/incident-report-details',
                  extra: showsTypeTabs
                      ? IncidentReportDetailsRouteArgs(report: list[index], reportType: selectedReportType)
                      : list[index],
                ),
                onResponseTap: () async {
                  final result = await showCompanyIncidentResponseDialog(context, report: list[index]);
                  if (result == true && context.mounted) {
                    context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
                    context.read<IncidentReportListBloc>().add(const RefreshPaginationList());
                  }
                },
                onAssignTap: () async {
                  final result = await showAssignIncidentReportDialog(context, report: list[index]);
                  if (result == true && context.mounted) {
                    context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
                    context.read<IncidentReportListBloc>().add(const RefreshPaginationList());
                  }
                },
                onHistoryTap: () => showIncidentAssignmentHistoryDialog(context, report: list[index]),
                onEditTap: () async {
                  final result = await showIncidentReportFormDialog(context, args: list[index]);
                  if (result == true && context.mounted) {
                    context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
                    context.read<IncidentReportListBloc>().add(const RefreshPaginationList());
                  }
                },
                onDeleteTap: () => onDeleteIncidentReport(
                  context,
                  onTap: () {
                    context.pop();
                    context.read<IncidentReportListBloc>().add(
                      DeleteIncidentReport(list[index].id.toString(), () {
                        context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
                        showSuccessMessage(context: context, content: l10n.incidentReportDeletedSuccessfully);
                      }),
                    );
                  },
                ),
              ),
            ),
            _buildBottomLoader(context, list),
            SliverGap(mediaQueryPadding.bottom + Spacing.normal),
          ],
        ),
      );
    }

    final listContent = Scaffold(
      appBar: CustomAppBar(
        title: l10n.incidentReportList,
        action: isCompany || isSiteUser
            ? [
                BlocBuilder<IncidentReportListBloc, PaginationListState<IncidentReportResponseData>>(
                  builder: (context, state) {
                    if (state.data.isEmpty) return const SizedBox.shrink();
                    return ExportPopupMenuButton(
                      isExportingNotifier: _isExportingNotifier,
                      onSelected: (exportType) {
                        bloc.add(
                          ExportIncidentReportListEvent(
                            exportType: exportType,
                            onStart: () => _isExportingNotifier.value = true,
                            onStop: () {
                              if (mounted) _isExportingNotifier.value = false;
                            },
                            onSuccess: (filePath) => context.showExportSuccess(filePath),
                          ),
                        );
                      },
                    );
                  },
                ),
              ]
            : const [],
      ),
      floatingActionButton: isGuard || (isSiteUser && selectedReportType == UserType.siteSupervisor.value)
          ? CommonFloatingButton(
              onPressed: () async {
                final result = await showIncidentReportFormDialog(context);
                if (result == true && context.mounted) {
                  context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
                  context.read<IncidentReportListBloc>().add(const RefreshPaginationList());
                }
              },
            )
          : null,
      body: SafeArea(
        top: false,
        child: Column(
          children: [
            if (showsTypeTabs)
              FillTabBar(
                isScrollable: true,
                padding: const EdgeInsets.symmetric(horizontal: Spacing.normal),
                labelPadding: const EdgeInsets.symmetric(horizontal: Spacing.medium),
                onTap: (index) {
                  final reportType = isSiteUser
                      ? switch (index) {
                          0 => UserType.siteSupervisor.value,
                          _ => UserType.guard.value,
                        }
                      : switch (index) {
                          0 => UserType.siteManagement.value,
                          1 => UserType.siteSupervisor.value,
                          _ => UserType.guard.value,
                        };
                  context.read<IncidentReportListBloc>().add(ChangeIncidentReportType(reportType));
                },
                tabs: [
                  if (!isSiteUser)
                    Tab(
                      child: TabBadgeText(
                        text: l10n.sitesManagement,
                        count: dashboardSummary?.pendingSiteManagementIncidentReports,
                      ),
                    ),
                  Tab(
                    child: TabBadgeText(
                      text: l10n.siteSupervisor,
                      count: dashboardSummary?.pendingSiteSupervisorIncidentReports,
                    ),
                  ),
                  Tab(
                    child: TabBadgeText(text: l10n.employee, count: dashboardSummary?.pendingGuardIncidentReports),
                  ),
                ],
              ),
            if (showSearchAndFilter)
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.large).copyWith(top: Spacing.xMedium),
                child: BlocSelector<IncidentReportListBloc, PaginationListState<IncidentReportResponseData>, bool>(
                  selector: (_) => bloc.isFilterApplied,
                  builder: (context, isFilterApplied) {
                    return SearchTextField(
                      controller: _searchController,
                      hasActiveFilter: isFilterApplied,
                      onChanged: (value) => bloc.add(SearchIncidentReportList(value)),
                      onTapFilter: () async {
                        final result = await filterIncidentReportDialog(
                          context: context,
                          selectStatus: bloc.selectStatus,
                          selectSite: bloc.selectSite?.nameWithEmail,
                          siteList: bloc.siteList?.map((element) => element.nameWithEmail).toList() ?? [],
                          selectGuard: bloc.selectGuard?.nameWithEmail,
                          guardList:
                              bloc.guardList
                                  ?.where((e) => (e.name?.trim() ?? '').isNotEmpty && (e.email?.trim() ?? '').isNotEmpty)
                                  .map((e) => e.nameWithEmail)
                                  .toList() ??
                              [],
                          fromDate: bloc.startDate,
                          toDate: bloc.endDate,
                          showSiteFilter: showSiteFilter,
                          showGuardFilter: showGuardFilter,
                        );
                        if (result == null) return;
                        if (result['reset'] == true) {
                          _searchController.clear();
                          bloc.add(const ClearIncidentReportFilters());
                          return;
                        }
                        bloc.add(
                          OnApplyIncidentReportFilterEvent(
                            selectStatus: result['selectStatus'] as String?,
                            selectSite: result['selectSite'] as String?,
                            selectGuard: result['selectGuard'] as String?,
                            fromDate: result['fromDate'] as String?,
                            toDate: result['toDate'] as String?,
                          ),
                        );
                      },
                    );
                  },
                ),
              ),
            Expanded(
              child: RefreshIndicator(
                displacement: mediaQueryPadding.top + Spacing.small,
                onRefresh: () {
                  bloc.add(const RefreshPaginationList());
                  return Future.value();
                },
                child: LoadMoreListener(
                  onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
                  child: buildBody(),
                ),
              ),
            ),
          ],
        ),
      ),
    );

    return showsTypeTabs
        ? DefaultTabController(length: isSiteUser ? 2 : 3, child: listContent)
        : listContent;
  }

  Widget _buildBottomLoader(BuildContext context, List<IncidentReportResponseData> list) {
    final reachAtEnd = context.select<IncidentReportListBloc, bool>((value) => value.state.reachAtEnd);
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
  }
}
