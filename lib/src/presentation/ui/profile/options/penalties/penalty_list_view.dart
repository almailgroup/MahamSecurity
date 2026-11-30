import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/dashboard_summary_model.dart';
import 'package:security_saas/src/data/model/penalty_model.dart';
import 'package:security_saas/src/data/repository/penalty_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/dashboard_summary/dashboard_summary.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/penalty_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/penalty_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/penalty_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/penalty_detail_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/add_penalty_sheet.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/approve_penalty_dialog.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_filter_dialog.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_list_item.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/reject_penalty_dialog.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/revoke_penalty_dialog.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class PenaltyListScreen extends StatelessWidget {
  const PenaltyListScreen({super.key, this.embedded = false});

  final bool embedded;

  @override
  Widget build(BuildContext context) {
    final content = const _PenaltyListView();

    if (embedded) {
      return content;
    }

    final loggedInType = UserType.fromValue(RepositoryProvider.of<UserRepository>(context).getCurrentUser()?.userType);
    final showWorkforceTabs = loggedInType == UserType.siteSupervisor;

    return BlocProvider(
      create: (context) => PenaltyListBloc(
        const PenaltyListState(),
        repository: RepositoryProvider.of<PenaltyRepository>(context),
        amazonRepository: RepositoryProvider.of<AmazonRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
      )..assigneeUserType = showWorkforceTabs ? UserType.guard.value : null,
      child: content,
    );
  }
}

class _PenaltyListView extends StatefulWidget {
  const _PenaltyListView();

  @override
  State<_PenaltyListView> createState() => _PenaltyListViewState();
}

class _PenaltyListViewState extends State<_PenaltyListView> {
  late final TextEditingController _searchController;
  final ValueNotifier<bool> _isExportingNotifier = ValueNotifier(false);

  bool get _embedded {
    final provider = context.findAncestorWidgetOfExactType<PenaltyListScreen>();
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
    _isExportingNotifier.dispose();
    super.dispose();
  }

  Future<void> _openDetail(PenaltyModel item) async {
    await Navigator.of(context).push<void>(
      MaterialPageRoute<void>(
        builder: (ctx) => BlocProvider.value(
          value: context.read<PenaltyListBloc>(),
          child: PenaltyDetailScreen(item: item),
        ),
      ),
    );
  }

  Future<void> _openAddPenalty() async {
    final assigneeUserType = context.read<PenaltyListBloc>().assigneeUserType;
    await showAddPenaltySheet(context, args: AddPenaltySheetArgs(assigneeUserType: assigneeUserType));
  }

  Future<void> _onApprove(PenaltyModel item) async {
    final amount = await showApprovePenaltyDialog(context: context, initialAmount: item.penaltyAmount ?? 0);
    if (amount == null || !mounted) return;

    final success = await context.read<PenaltyListBloc>().approvePenalty(id: item.id, companyPenaltyAmount: amount);
    if (!mounted || !success) return;
    showSuccessMessage(context: context, content: context.localizations.penaltyApprovedSuccessfully);
    context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
  }

  Future<void> _onReject(PenaltyModel item) async {
    final reason = await showRejectPenaltyDialog(context: context);
    if (reason == null || !mounted) return;

    final success = await context.read<PenaltyListBloc>().rejectPenalty(id: item.id, rejectReason: reason);
    if (!mounted || !success) return;
    showSuccessMessage(context: context, content: context.localizations.penaltyRejectedSuccessfully);
    context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
  }

  Future<void> _onRevoke(PenaltyModel item) async {
    final result = await showRevokePenaltyDialog(
      context: context,
      requireAttendanceAction: item.isDayFinalAttendanceAction == true,
      previousActionExists: item.hasPreviousDayFinalAction == true,
      previousActionLabel: item.previousDayFinalActionLabel,
      previousRejectionActionType: item.previousDayFinalRejectionActionType,
      previousPenaltyAmount: item.previousDayFinalPenaltyAmount,
    );
    if (result == null || !mounted) return;

    final success = await context.read<PenaltyListBloc>().revokePenalty(
      id: item.id,
      revokeReason: result.revokeReason,
      attendanceAction: result.attendanceAction,
    );
    if (!mounted || !success) return;
    showSuccessMessage(context: context, content: context.localizations.penaltyRevokedSuccessfully);
    context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
  }

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final bloc = context.read<PenaltyListBloc>();
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final l10n = context.localizations;
    final dashboardSummary = context.select<DashboardSummaryBloc, DashboardSummaryModel?>((bloc) => bloc.state.summary);
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = userType == UserType.companyRole;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.penaltyList.key);
    final canViewDetail = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.penaltyView.key);
    final canAdd =
        userType != UserType.guard && (!isSupervisor || rolePermissionList.contains(RolePermissionEnum.penaltyAdd.key));
    final canReview = canReviewPenalties(userType, rolePermissionList);
    final canFilterBySite =
        userType == UserType.company ||
        (isSupervisor &&
            (rolePermissionList.contains(RolePermissionEnum.siteList.key) ||
                rolePermissionList.contains(RolePermissionEnum.siteSupervisorList.key)));

    if (!canView) {
      return _embedded
          ? const AccessDeniedView()
          : Scaffold(
              appBar: CustomAppBar(title: l10n.penalties),
              body: const AccessDeniedView(),
            );
    }

    final loggedInType =
        userType ?? UserType.fromValue(RepositoryProvider.of<UserRepository>(context).getCurrentUser()?.userType);
    final showWorkforceTabs = !_embedded && loggedInType == UserType.siteSupervisor;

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
                  Tab(
                    child: TabBadgeText(text: l10n.employees, count: dashboardSummary?.pendingPenalties),
                  ),
                  Tab(
                    child: TabBadgeText(
                      text: l10n.siteSupervisors,
                      count: dashboardSummary?.pendingPenaltiesSiteSupervisors,
                    ),
                  ),
                ],
              ),
            ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
            child: BlocSelector<PenaltyListBloc, PenaltyListState, bool>(
              selector: (_) => bloc.isFilterApplied,
              builder: (context, isFilterApplied) {
                return SearchTextField(
                  controller: _searchController,
                  hasActiveFilter: bloc.filtersLocked ? false : isFilterApplied,
                  onChanged: (value) => bloc.add(SearchPenaltyList(value)),
                  onTapFilter: bloc.filtersLocked
                      ? null
                      : () async {
                          final result = await showPenaltyFilterDialog(
                            context: context,
                            selectedStatus: bloc.statusFilter,
                            fromDateController: TextEditingController(
                              text: CommonDateFilterField.toDisplayDate(bloc.fromDateFilter),
                            ),
                            toDateController: TextEditingController(
                              text: CommonDateFilterField.toDisplayDate(bloc.toDateFilter),
                            ),
                            showSiteFilters: canFilterBySite,
                            showSiteSupervisorFilter: bloc.assigneeUserType != UserType.siteSupervisor.value,
                            selectedSiteId: bloc.siteIdFilter,
                            selectedSiteName: bloc.siteNameFilter,
                            selectedSiteSupervisorId: bloc.siteSupervisorIdFilter,
                            selectedSiteSupervisorName: bloc.siteSupervisorNameFilter,
                            onClearFilter: isFilterApplied ? () => bloc.add(const ClearPenaltyFilters()) : null,
                          );
                          if (result != null) {
                            bloc.add(
                              ApplyPenaltyFilter(
                                status: result['status'] as int?,
                                fromDate: result['fromDate'] as String?,
                                toDate: result['toDate'] as String?,
                                siteId: result['siteId'] as String?,
                                siteName: result['siteName'] as String?,
                                siteSupervisorId: result['siteSupervisorId'] as String?,
                                siteSupervisorName: result['siteSupervisorName'] as String?,
                              ),
                            );
                          }
                        },
                );
              },
            ),
          ),
          Expanded(
            child: BlocBuilder<PenaltyListBloc, PenaltyListState>(
              builder: (context, state) {
                final loading = state.loading;
                final list = state.data;
                final error = state.error;

                if (error != null && list.isEmpty && !loading) {
                  return SafeArea(
                    child: Center(
                      child: DataErrorView(error: error, onRetry: () => bloc.add(const RefreshPaginationList())),
                    ),
                  );
                }

                if (!loading && list.isEmpty) {
                  return Center(
                    child: EmptyDataView(
                      icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
                      title: l10n.noPenaltiesFound,
                    ),
                  );
                }

                if (loading && list.isEmpty) {
                  return ListView.separated(
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                    itemCount: 10,
                    physics: const NeverScrollableScrollPhysics(),
                    shrinkWrap: true,
                    itemBuilder: (c, _) => const PenaltyListItemShimmer(),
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
                              return PenaltyListItem(
                                item: item,
                                timezone: timezone,
                                onApprove: canReview && item.isPending ? () => _onApprove(item) : null,
                                onReject: canReview && item.isPending ? () => _onReject(item) : null,
                                onRevoke: canReview && item.isApproved ? () => _onRevoke(item) : null,
                                onTap: () {
                                  if (canViewDetail) {
                                    _openDetail(item);
                                  }
                                },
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
        title: l10n.penalties,
        action: [
          BlocBuilder<PenaltyListBloc, PenaltyListState>(
            builder: (context, state) {
              if (!bloc.isFilterApplied) {
                return const SizedBox.shrink();
              }
              return TextButton(
                onPressed: () => bloc.add(const ClearPenaltyFilters()),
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
          BlocBuilder<PenaltyListBloc, PenaltyListState>(
            builder: (context, state) {
              if (state.data.isEmpty) return const SizedBox.shrink();
              return ExportPopupMenuButton(
                isExportingNotifier: _isExportingNotifier,
                onSelected: (exportType) {
                  bloc.add(
                    ExportPenaltyListEvent(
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
        ],
      ),
      floatingActionButton: BlocBuilder<PenaltyListBloc, PenaltyListState>(
        builder: (context, state) {
          final onEmployeeTab = !showWorkforceTabs || bloc.assigneeUserType != UserType.siteSupervisor.value;
          if (!canAdd || !onEmployeeTab) return const SizedBox.shrink();
          return CommonFloatingButton(onPressed: _openAddPenalty);
        },
      ),
      body: body,
    );
    if (!showWorkforceTabs) return page;
    return DefaultTabController(length: 2, child: page);
  }
}
