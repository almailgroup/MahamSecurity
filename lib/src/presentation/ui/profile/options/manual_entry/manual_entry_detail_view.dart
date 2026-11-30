import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/data/repository/attendance_approval_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/attendance_approval_detail_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_inline_action_buttons.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/logic/manual_entry_detail_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/logic/manual_entry_detail_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/manual_entry_actions.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/widgets/manual_entry_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/widgets/manual_entry_list_item.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/widgets/manual_entry_shift_detail_accordion.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/revoke_penalty_dialog.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class ManualEntryDetailScreen extends StatelessWidget {
  const ManualEntryDetailScreen({super.key, required this.item});

  final AttendanceApprovalModel item;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => ManualEntryDetailCubit(
        repository: RepositoryProvider.of<AttendanceApprovalRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
        initialDetail: item,
      ),
      child: _ManualEntryDetailLoader(item: item),
    );
  }
}

class _ManualEntryDetailLoader extends StatefulWidget {
  const _ManualEntryDetailLoader({required this.item});

  final AttendanceApprovalModel item;

  @override
  State<_ManualEntryDetailLoader> createState() => _ManualEntryDetailLoaderState();
}

class _ManualEntryDetailLoaderState extends State<_ManualEntryDetailLoader> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      context.read<ManualEntryDetailCubit>().fetchDetail(widget.item.id);
    });
  }

  @override
  Widget build(BuildContext context) {
    return _ManualEntryDetailView(item: widget.item);
  }
}

class _ManualEntryDetailView extends StatefulWidget {
  const _ManualEntryDetailView({required this.item});

  final AttendanceApprovalModel item;

  @override
  State<_ManualEntryDetailView> createState() => _ManualEntryDetailViewState();
}

class _ManualEntryDetailViewState extends State<_ManualEntryDetailView> with SingleTickerProviderStateMixin {
  late final TabController _tabController;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _onApprove(BuildContext context, ManualEntryDetailCubit cubit, AttendanceApprovalModel detail) async {
    await ManualEntryActions.showApproveDialog(
      context: context,
      item: widget.item,
      shiftContext: detail.shiftContext,
      onApprove: (result) async {
        final success = await cubit.approve(
          requestId: widget.item.id,
          appliedActionType: result.appliedActionType,
          appliedCheckInTime: result.appliedCheckInTime,
          appliedCheckOutTime: result.appliedCheckOutTime,
          appliedPenaltyAmount: result.appliedPenaltyAmount,
        );
        if (success && context.mounted) {
          Navigator.of(context).pop({
            'status': 2,
            'appliedActionType': result.appliedActionType,
            'appliedCheckInTime': result.appliedCheckInTime,
            'appliedCheckOutTime': result.appliedCheckOutTime,
            'appliedPenaltyAmount': result.appliedPenaltyAmount,
          });
        }
        return success;
      },
    );
  }

  Future<void> _onRevoke(BuildContext context, ManualEntryDetailCubit cubit, AttendanceApprovalModel detail) async {
    final result = await showRevokePenaltyDialog(
      context: context,
      requireAttendanceAction: true,
      previousActionExists: detail.hasPreviousDayFinalAction == true,
      previousActionLabel: detail.previousDayFinalActionLabel,
      previousRejectionActionType: detail.previousDayFinalRejectionActionType,
      previousPenaltyAmount: detail.previousDayFinalPenaltyAmount,
    );
    if (result == null || !context.mounted) return;

    final success = await cubit.revokePenalty(
      requestId: detail.id,
      revokeReason: result.revokeReason,
      attendanceAction: result.attendanceAction,
    );
    if (success && context.mounted) {
      showSuccessMessage(context: context, content: context.localizations.actionRevokedSuccessfully);
      Navigator.of(context).pop({'status': 6, 'revokeReason': result.revokeReason});
    }
  }

  Future<void> _onReject(BuildContext context, ManualEntryDetailCubit cubit, AttendanceApprovalModel detail) async {
    await ManualEntryActions.showRejectFlow(
      context: context,
      item: detail,
      shiftContext: detail.shiftContext,
      onReject: (result) async {
        final success = await cubit.reject(requestId: widget.item.id, rejectionReason: result.rejectionReason);
        if (success && context.mounted) {
          Navigator.of(context).pop({'status': 3, 'rejectionReason': result.rejectionReason});
        }
        return success;
      },
    );
  }

  Future<void> _onCancel(BuildContext context, ManualEntryDetailCubit cubit) async {
    await ManualEntryActions.showCancelDialog(
      context: context,
      onCancel: () async {
        final success = await cubit.cancel(requestId: widget.item.id);
        if (success && context.mounted) {
          Navigator.of(context).pop({'status': 5});
        }
        return success;
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = userType == UserType.companyRole;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.manualEntryList.key);
    final canReview = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.manualEntryAdd.key);

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: context.localizations.attendanceApprovalManualEntry),
        body: const AccessDeniedView(),
      );
    }

    return Scaffold(
      appBar: CustomAppBar(title: context.localizations.attendanceApprovalManualEntry),
      bottomNavigationBar: BlocBuilder<ManualEntryDetailCubit, ManualEntryDetailState>(
        builder: (context, state) {
          if (state.loading || state.detail == null) {
            return const SizedBox.shrink();
          }

          if (state.actionStatus is ProgressStatusProcessing || state.actionStatus is ProgressStatusSuccess) {
            return const SizedBox.shrink();
          }

          final detail = state.detail!;
          final showRevoke = canReviewPenalties(userType, rolePermissionList) && ManualEntryStatusHelper.canRevokePenalty(detail);
          if (showRevoke) {
            return BottomButtonView(
              child: AttendanceApprovalActionButton(
                label: context.localizations.approvalRevokeCurrentFinal.toUpperCase(),
                color: context.colorScheme.error,
                onPressed: () => _onRevoke(context, context.read<ManualEntryDetailCubit>(), detail),
                textStyle: context.textTheme.labelMedium,
              ),
            );
          }

          if (userType == UserType.guard || detail.status != 1) {
            // 1 = Pending for Manual Entry
            return const SizedBox.shrink();
          }
          if (userType != UserType.siteSupervisor && !canReview) {
            return const SizedBox.shrink();
          }

          return BottomButtonView(
            child: userType != UserType.siteSupervisor
                ? AttendanceApprovalInlineActionButtons(
                    onReject: () => _onReject(context, context.read<ManualEntryDetailCubit>(), detail),
                    onApprove: () => _onApprove(context, context.read<ManualEntryDetailCubit>(), detail),
                  )
                : AttendanceApprovalActionButton(
                    label: context.localizations.cancel.toUpperCase(),
                    color: context.colorScheme.error,
                    onPressed: () => _onCancel(context, context.read<ManualEntryDetailCubit>()),
                    textStyle: context.textTheme.labelMedium,
                  ),
          );
        },
      ),
      body: BlocBuilder<ManualEntryDetailCubit, ManualEntryDetailState>(
        builder: (context, state) {
          final detail = state.detail ?? widget.item;

          if (state.loading && state.detail == null) {
            return const Center(child: LoadingIndicator());
          }

          if (state.error != null && state.detail == null) {
            return SafeArea(
              child: Center(
                child: DataErrorView(
                  error: state.error!,
                  onRetry: () => context.read<ManualEntryDetailCubit>().fetchDetail(widget.item.id),
                ),
              ),
            );
          }

          return SafeArea(
            child: NestedScrollView(
              headerSliverBuilder: (context, innerBoxIsScrolled) => [
                SliverToBoxAdapter(
                  child: Column(
                    children: [
                      Padding(
                        padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.large, Spacing.medium),
                        child: ManualEntryListItem(
                          item: detail,
                          onTap: () {},
                          showInlineActions: false,
                          isDetailedAction: true,
                          userType: userType,
                        ),
                      ),
                      ManualEntryRemainingDetailsHeaderCard(detail: detail),
                    ],
                  ),
                ),
                SliverOverlapAbsorber(
                  handle: NestedScrollView.sliverOverlapAbsorberHandleFor(context),
                  sliver: SliverPersistentHeader(
                    pinned: true,
                    delegate: AttendanceApprovalStickyTabBarHeaderDelegate(
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            borderRadius: ShapeBorderRadius.medium,
                            border: Border.all(color: context.colorScheme.outline.applyOpacity(0.25)),
                          ),
                          child: FillTabBar(
                            controller: _tabController,
                            tabs: [
                              Tab(text: context.localizations.attendanceApprovalShiftActions),
                              Tab(text: context.localizations.attendanceApprovalActionHistory),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ],
              body: TabBarView(
                controller: _tabController,
                children: [
                  ManualEntryShiftActionsTab(detail: detail, timezone: timezone),
                  AttendanceApprovalActionHistoryTab(detail: detail, timezone: timezone),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

class ManualEntryShiftActionsTab extends StatelessWidget {
  const ManualEntryShiftActionsTab({super.key, required this.detail, required this.timezone});

  final AttendanceApprovalModel detail;
  final String timezone;

  String _formatDate(DateTime? dateTime) {
    if (dateTime == null) return '—';
    return dateTime.convertUtcToZone(timezone, 'dd-MM-yyyy');
  }

  String _formatTime(DateTime? dateTime) {
    if (dateTime == null) return '—';
    return dateTime.convertUtcToZone(timezone, 'hh:mm a');
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final shiftContext = detail.shiftContext;
    final isLoading = shiftContext == null;

    if (isLoading) {
      return const Center(child: LoadingIndicator());
    }

    final existingActions = shiftContext.existingRequestActions ?? const <ExistingRequestAction>[];
    final displayableActions = shiftContext.dayRequests ?? shiftContext.displayableExistingActions ?? existingActions;

    return CustomScrollView(
      physics: const AlwaysScrollableScrollPhysics(),
      slivers: [
        SliverOverlapInjector(handle: NestedScrollView.sliverOverlapAbsorberHandleFor(context)),
        if (displayableActions.isEmpty)
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.all(Spacing.large),
              child: EmptyDataView(
                icon: LottieBuilder.asset(LottieFiles.emptyView, height: 120, fit: BoxFit.cover),
                title: l10n.attendanceApprovalNoExistingActionsFound,
              ),
            ),
          )
        else
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.all(Spacing.large),
              child: Center(
                child: ConstrainedBox(
                  constraints: LayoutConstraints.medium,
                  child: CommonCard(
                    child: Padding(
                      padding: const EdgeInsets.all(Spacing.medium),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(
                            'Manual entry requests for this day',
                            style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                          ),
                          const CommonDivider(paddingSize: Spacing.medium),
                          Wrap(
                            spacing: Spacing.small,
                            runSpacing: Spacing.small,
                            children: [
                              _buildChip(
                                context,
                                l10n.employee,
                                shiftContext.guardName ?? detail.guard?.name ?? '—',
                                Icons.person_outline,
                              ),
                              _buildChip(
                                context,
                                l10n.date,
                                _formatDate(shiftContext.shiftDate),
                                Icons.calendar_today_outlined,
                              ),
                              _buildChip(context, l10n.shift, shiftContext.shiftName ?? '—', Icons.wb_sunny_outlined),
                            ],
                          ),
                          const Gap(Spacing.normal),
                          Text(
                            'Review all manual entry requests submitted for this guard on the same shift day.',
                            style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface.applyOpacity(0.7)),
                          ),
                          const Gap(Spacing.normal),
                          ...displayableActions.map(
                            (action) => Padding(
                              padding: const EdgeInsets.only(bottom: Spacing.small),
                              child: CompactActionRow(
                                action: action,
                                formatDate: _formatDate,
                                formatTime: _formatTime,
                                isManualEntryContext: true,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }

  Widget _buildChip(BuildContext context, String label, String value, IconData icon) {
    final colorScheme = context.colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small),
      decoration: BoxDecoration(
        color: colorScheme.surface,
        borderRadius: ShapeBorderRadius.small,
        border: Border.all(color: colorScheme.outline.applyOpacity(0.2)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 16, color: colorScheme.onSurface.applyOpacity(0.5)),
          const Gap(Spacing.small),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: context.textTheme.labelSmall?.copyWith(
                  color: colorScheme.onSurface.applyOpacity(0.5),
                  fontSize: 10,
                ),
              ),
              Text(value, style: context.textTheme.labelMedium?.copyWith(fontWeight: FontWeight.bold)),
            ],
          ),
        ],
      ),
    );
  }
}

class ManualEntryRemainingDetailsHeaderCard extends StatelessWidget {
  const ManualEntryRemainingDetailsHeaderCard({super.key, required this.detail});

  final AttendanceApprovalModel detail;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;

    final siteActionSummary = detail.detailedSiteRequestedActionLabel;
    final companyActionSummary = detail.appliedActionType != null ? detail.detailedCompanyAppliedActionLabel : null;
    final reasonText = detail.reason?.trim();
    final displayReason = (reasonText != null && reasonText.isNotEmpty) ? reasonText : 'No reason';
    final hasCompare = detail.hasDifferentCompanyAction;

    return Padding(
      padding: const EdgeInsets.fromLTRB(Spacing.large, 0, Spacing.large, Spacing.medium),
      child: Center(
        child: ConstrainedBox(
          constraints: LayoutConstraints.medium,
          child: CommonCard(
            child: Padding(
              padding: const EdgeInsets.all(Spacing.medium),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (hasCompare) ...[
                    Text(
                      l10n.manualEntryActionCompareText,
                      style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface.applyOpacity(0.7)),
                    ),
                    const Gap(Spacing.small),
                    Container(
                      padding: const EdgeInsets.all(Spacing.medium),
                      decoration: BoxDecoration(
                        color: Colors.amber.shade50.withValues(alpha: 0.6),
                        borderRadius: ShapeBorderRadius.small,
                        border: Border.all(color: Colors.amber.shade300),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            l10n.siteRequestedUpper,
                            style: textTheme.labelSmall?.copyWith(
                              color: Colors.amber.shade900,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          const Gap(4),
                          Text(siteActionSummary, style: textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
                        ],
                      ),
                    ),
                    const Gap(Spacing.small),
                    Container(
                      padding: const EdgeInsets.all(Spacing.medium),
                      decoration: BoxDecoration(
                        color: Colors.green.shade50.withValues(alpha: 0.6),
                        borderRadius: ShapeBorderRadius.small,
                        border: Border.all(color: Colors.green.shade300),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            l10n.companyAppliedUpper,
                            style: textTheme.labelSmall?.copyWith(
                              color: Colors.green.shade900,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          const Gap(4),
                          Text(
                            companyActionSummary ?? '—',
                            style: textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                          ),
                        ],
                      ),
                    ),
                    const Gap(Spacing.medium),
                  ],
                  Container(
                    padding: const EdgeInsets.all(Spacing.medium),
                    decoration: BoxDecoration(
                      color: colorScheme.surfaceContainerHighest.applyOpacity(0.4),
                      borderRadius: ShapeBorderRadius.small,
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          l10n.reason,
                          style: textTheme.labelSmall?.copyWith(color: colorScheme.onSurface.applyOpacity(0.5)),
                        ),
                        const Gap(4),
                        Text(displayReason, style: textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w500)),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
