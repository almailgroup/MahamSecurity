import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/data/model/dashboard_summary_model.dart';
import 'package:security_saas/src/data/repository/attendance_approval_repository.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/dashboard_summary/dashboard_summary.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/logic/manual_entry_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/logic/manual_entry_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/logic/manual_entry_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/manual_entry_actions.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/manual_entry_detail_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/widgets/manual_entry_filter_dialog.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/widgets/manual_entry_list_item.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/revoke_penalty_dialog.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../../localization/localization.dart';

class ManualEntryListScreen extends StatelessWidget {
  final String? initialSearch;
  final int? status;
  final String? fromDate;
  final String? toDate;
  final bool embedded;

  const ManualEntryListScreen({
    super.key,
    this.initialSearch,
    this.status,
    this.fromDate,
    this.toDate,
    this.embedded = false,
  });

  @override
  Widget build(BuildContext context) {
    final content = _ManualEntryListView(initialSearch: initialSearch);

    if (embedded) {
      return content;
    }

    final loggedInType = UserType.fromValue(
      RepositoryProvider.of<UserRepository>(context).getCurrentUser()?.userType,
    );
    final showWorkforceTabs =
        loggedInType == UserType.company ||
        loggedInType == UserType.companyRole ||
        loggedInType == UserType.siteManagement ||
        loggedInType == UserType.siteSupervisor;

    return BlocProvider(
      create: (context) {
        final bloc = ManualEntryListBloc(
          const ManualEntryListState(),
          repository: RepositoryProvider.of<AttendanceApprovalRepository>(context),
          loadingHandler: LoadingDialogHandler(context: context),
        );
        if (initialSearch != null) {
          bloc.search = initialSearch;
        }
        if (status != null) {
          bloc.statusFilter = status;
        }
        if (fromDate != null || toDate != null) {
          bloc.fromDateFilter = fromDate;
          bloc.toDateFilter = toDate;
        }
        if (showWorkforceTabs) {
          bloc.assigneeUserType = UserType.guard.value;
        }
        return bloc;
      },
      child: content,
    );
  }
}

class _ManualEntryListView extends StatefulWidget {
  final String? initialSearch;

  const _ManualEntryListView({this.initialSearch});

  @override
  State<_ManualEntryListView> createState() => _ManualEntryListViewState();
}

class _ManualEntryListViewState extends State<_ManualEntryListView> {
  late final TextEditingController _searchController;

  bool get _embedded {
    final provider = context.findAncestorWidgetOfExactType<ManualEntryListScreen>();
    return provider?.embedded ?? false;
  }

  @override
  void initState() {
    super.initState();
    _searchController = TextEditingController(text: widget.initialSearch);
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _openDetail(AttendanceApprovalModel item) async {
    final result = await Navigator.of(context).push<dynamic>(
      MaterialPageRoute<dynamic>(
        builder: (ctx) => BlocProvider.value(
          value: context.read<ManualEntryListBloc>(),
          // Provide the bloc so it can be refreshed if needed, or just let DetailScreen be independent
          child: ManualEntryDetailScreen(item: item),
        ),
      ),
    );

    if (!mounted || result == null) return;

    final bloc = context.read<ManualEntryListBloc>();
    if (result is Map<String, dynamic> && result['status'] == 6) {
      if (bloc.statusFilter != null && bloc.statusFilter != 6) {
        bloc.add(RemoveManualEntryItem(item.id));
      } else {
        bloc.add(
          UpdateManualEntryItem(
            item.copyWith(
              status: 6,
              revokeReason: result['revokeReason'] as String?,
              isDayFinalAttendanceAction: false,
            ),
          ),
        );
      }
      return;
    }
    if (bloc.statusFilter == 1) {
      bloc.add(RemoveManualEntryItem(item.id));
    } else {
      if (result is Map<String, dynamic>) {
        final status = result['status'] as int;
        bloc.add(
          UpdateManualEntryItem(
            item.copyWith(
              status: status,
              companyStatus: status,
              effectiveStatus: status,
              rejectionReason: result['rejectionReason'] as String?,
              appliedActionType: result['appliedActionType'] as int?,
              appliedCheckInTime: result['appliedCheckInTime'] as String?,
              appliedCheckOutTime: result['appliedCheckOutTime'] as String?,
              appliedPenaltyAmount: result['appliedPenaltyAmount'] as num?,
            ),
          ),
        );
      }
    }
  }

  Future<void> _onApprove(AttendanceApprovalModel item) async {
    final bloc = context.read<ManualEntryListBloc>();

    try {
      bloc.loadingHandler.startLoading();
      final detailData = await bloc.repository.getManualEntryDetail(requestId: item.id);
      bloc.loadingHandler.stopLoading();

      if (!mounted) return;

      await ManualEntryActions.showApproveDialog(
        context: context,
        item: item,
        shiftContext: detailData.shiftContext,
        onApprove: (result) async {
          final success = await bloc.approveItem(
            requestId: item.id,
            appliedActionType: result.appliedActionType,
            appliedCheckInTime: result.appliedCheckInTime,
            appliedCheckOutTime: result.appliedCheckOutTime,
            appliedPenaltyAmount: result.appliedPenaltyAmount,
          );
          return success;
        },
      );
    } catch (error) {
      bloc.loadingHandler.stopLoading();
      if (!mounted) return;
      bloc.handleError(error, StackTrace.current);
    }
  }

  Future<void> _onReject(AttendanceApprovalModel item) async {
    final bloc = context.read<ManualEntryListBloc>();

    try {
      bloc.loadingHandler.startLoading();
      final detailData = await bloc.repository.getManualEntryDetail(requestId: item.id);
      bloc.loadingHandler.stopLoading();

      if (!mounted) return;

      await ManualEntryActions.showRejectFlow(
        context: context,
        item: item,
        shiftContext: detailData.shiftContext,
        onReject: (result) async {
          final success = await bloc.rejectItem(requestId: item.id, rejectionReason: result.rejectionReason);
          return success;
        },
      );
    } catch (error) {
      bloc.loadingHandler.stopLoading();
      if (!mounted) return;
      bloc.handleError(error, StackTrace.current);
    }
  }

  Future<void> _onRevoke(AttendanceApprovalModel item) async {
    final result = await showRevokePenaltyDialog(
      context: context,
      requireAttendanceAction: true,
      previousActionExists: item.hasPreviousDayFinalAction == true,
      previousActionLabel: item.previousDayFinalActionLabel,
      previousRejectionActionType: item.previousDayFinalRejectionActionType,
      previousPenaltyAmount: item.previousDayFinalPenaltyAmount,
    );
    if (result == null || !mounted) return;

    final success = await context.read<ManualEntryListBloc>().revokePenalty(
      requestId: item.id,
      revokeReason: result.revokeReason,
      attendanceAction: result.attendanceAction,
    );
    if (!mounted || !success) return;
    showSuccessMessage(context: context, content: context.localizations.actionRevokedSuccessfully);
    context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
  }

  Future<void> _onCancel(AttendanceApprovalModel item) async {
    final bloc = context.read<ManualEntryListBloc>();

    await ManualEntryActions.showCancelDialog(
      context: context,
      onCancel: () => bloc.cancelItem(requestId: item.id),
    );
  }

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final bloc = context.read<ManualEntryListBloc>();

    final l10n = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final dashboardSummary = context.select<DashboardSummaryBloc, DashboardSummaryModel?>((bloc) => bloc.state.summary);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = userType == UserType.companyRole;
    final isGuard = userType == UserType.guard;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.manualEntryList.key);
    final canReview = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.manualEntryAdd.key);
    final canRevokePenalty = canReviewPenalties(userType, rolePermissionList);

    if (!canView) {
      return _embedded
          ? const AccessDeniedView()
          : Scaffold(
              appBar: CustomAppBar(title: l10n.attendanceApprovalManualEntry),
              body: const AccessDeniedView(),
            );
    }

    final loggedInType = userType ??
        UserType.fromValue(RepositoryProvider.of<UserRepository>(context).getCurrentUser()?.userType);
    final showWorkforceTabs =
        !_embedded &&
        (loggedInType == UserType.company ||
            loggedInType == UserType.companyRole ||
            loggedInType == UserType.siteManagement ||
            loggedInType == UserType.siteSupervisor);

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
                    child: TabBadgeText(text: l10n.employees, count: dashboardSummary?.pendingManualEntries),
                  ),
                  Tab(
                    child: TabBadgeText(
                      text: l10n.siteSupervisors,
                      count: dashboardSummary?.pendingManualEntriesSiteSupervisors,
                    ),
                  ),
                ],
              ),
            ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
            child: BlocSelector<ManualEntryListBloc, ManualEntryListState, bool>(
              selector: (_) => bloc.isFilterApplied,
              builder: (context, isFilterApplied) {
                return SearchTextField(
                  controller: _searchController,
                  hasActiveFilter: bloc.filtersLocked ? false : isFilterApplied,
                  onChanged: (value) => bloc.add(SearchManualEntryList(value)),
                  onTapFilter: bloc.filtersLocked ? null : () async {
                    final result = await showManualEntryFilterDialog(
                      context: context,
                      selectedStatus: bloc.statusFilter,
                      fromDateController: TextEditingController(text: bloc.fromDateFilter),
                      toDateController: TextEditingController(text: bloc.toDateFilter),
                      onClearFilter: isFilterApplied ? () => bloc.add(const ClearManualEntryFilters()) : null,
                    );
                    if (result != null) {
                      bloc.add(
                        ApplyManualEntryFilter(
                          status: result['status'] as int?,
                          fromDate: result['fromDate'] as String?,
                          toDate: result['toDate'] as String?,
                        ),
                      );
                    }
                  },
                );
              },
            ),
          ),
          Expanded(
            child: BlocBuilder<ManualEntryListBloc, ManualEntryListState>(
              builder: (context, state) {
                final loading = state.loading;
                final list = state.data;
                final error = state.error;

                if (error != null && list.isEmpty && !loading) {
                  return Center(
                    child: DataErrorView(error: error, onRetry: () => bloc.add(const RefreshPaginationList())),
                  );
                }

                return RefreshIndicator(
                  displacement: mediaQueryPadding.top + Spacing.small,
                  onRefresh: () async {
                    bloc.add(const RefreshPaginationList());
                    await bloc.stream.firstWhere((s) => !s.loading);
                  },
                  child: ColoredBox(
                    color: context.colorScheme.surfaceContainerLow,
                    child: LoadMoreListener(
                      onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
                      child: CustomScrollView(
                        slivers: [
                          if (loading && list.isEmpty)
                            SliverList(
                              delegate: SliverChildBuilderDelegate(
                                (context, index) => const Padding(
                                  padding: EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.small),
                                  child: ManualEntryListItemShimmer(),
                                ),
                                childCount: 5,
                              ),
                            )
                          else if (!loading && list.isEmpty)
                            SliverFillRemaining(
                              child: Center(
                                child: EmptyDataView(
                                  icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
                                  title: l10n.attendanceApprovalManualEntry,
                                  description: l10n.noAttendanceApprovalsDesc,
                                ),
                              ),
                            )
                          else ...[
                            SliverSafeArea(
                              top: false,
                              bottom: false,
                              minimum: const EdgeInsets.symmetric(horizontal: Spacing.large),
                              sliver: SliverList.separated(
                                itemCount: list.length,
                                separatorBuilder: (context, index) => const Gap(Spacing.normal),
                                itemBuilder: (context, index) {
                                  return ManualEntryListItem(
                                    item: list[index],
                                    onTap: () => _openDetail(list[index]),
                                    showInlineActions: !isGuard && (userType == UserType.siteSupervisor || canReview),
                                    onApprove: canReview ? () => _onApprove(list[index]) : null,
                                    onReject: canReview ? () => _onReject(list[index]) : null,
                                    onCancel: userType == UserType.siteSupervisor ? () => _onCancel(list[index]) : null,
                                    onRevoke: canRevokePenalty ? () => _onRevoke(list[index]) : null,
                                    userType: userType,
                                  );
                                },
                              ),
                            ),
                            SliverVisibility(
                              visible: !state.reachAtEnd && list.isNotEmpty,
                              sliver: const SliverMainAxisGroup(
                                slivers: [
                                  SliverPadding(
                                    padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                                    sliver: SliverToBoxAdapter(child: LoadingIndicator(size: 30)),
                                  ),
                                ],
                              ),
                            ),
                          ],
                          SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                        ],
                      ),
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
      appBar: CustomAppBar(title: l10n.attendanceApprovalManualEntry),
      body: body,
    );
    if (!showWorkforceTabs) return page;
    return DefaultTabController(length: 2, child: page);
  }
}
