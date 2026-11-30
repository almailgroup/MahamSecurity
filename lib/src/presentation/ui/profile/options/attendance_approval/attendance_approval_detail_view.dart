import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/data/repository/attendance_approval_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/helpers/attendance_approval_action_ui_helper.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/logic/attendance_approval_detail_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/logic/attendance_approval_detail_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_actions.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_inline_action_buttons.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_list_item.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/widgets/manual_entry_shift_detail_accordion.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/revoke_penalty_dialog.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class AttendanceApprovalDetailScreen extends StatelessWidget {
  const AttendanceApprovalDetailScreen({super.key, required this.item});

  final AttendanceApprovalModel item;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AttendanceApprovalDetailCubit(
        repository: RepositoryProvider.of<AttendanceApprovalRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
        initialDetail: item,
      ),
      child: _AttendanceApprovalDetailLoader(item: item),
    );
  }
}

class _AttendanceApprovalDetailLoader extends StatefulWidget {
  const _AttendanceApprovalDetailLoader({required this.item});

  final AttendanceApprovalModel item;

  @override
  State<_AttendanceApprovalDetailLoader> createState() => _AttendanceApprovalDetailLoaderState();
}

class _AttendanceApprovalDetailLoaderState extends State<_AttendanceApprovalDetailLoader> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      context.read<AttendanceApprovalDetailCubit>().fetchDetail(widget.item.id);
    });
  }

  @override
  Widget build(BuildContext context) {
    return _AttendanceApprovalDetailView(item: widget.item);
  }
}

class _AttendanceApprovalDetailView extends StatefulWidget {
  const _AttendanceApprovalDetailView({required this.item});

  final AttendanceApprovalModel item;

  @override
  State<_AttendanceApprovalDetailView> createState() => _AttendanceApprovalDetailViewState();
}

class _AttendanceApprovalDetailViewState extends State<_AttendanceApprovalDetailView>
    with SingleTickerProviderStateMixin {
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

  Future<void> _onApprove(
    BuildContext context,
    AttendanceApprovalDetailCubit cubit,
    AttendanceApprovalModel detail,
  ) async {
    await AttendanceApprovalActions.showApproveDialog(
      context: context,
      item: detail,
      shiftContext: detail.shiftContext,
      onApprove: () async {
        final success = await cubit.approve(widget.item.id);
        if (success && context.mounted) {
          Navigator.of(context).pop({'status': 2});
        }
        return success;
      },
    );
  }

  Future<void> _onReject(
    BuildContext context,
    AttendanceApprovalDetailCubit cubit,
    AttendanceApprovalModel detail,
  ) async {
    await AttendanceApprovalActions.showRejectFlow(
      context: context,
      item: detail,
      shiftContext: detail.shiftContext,
      onReject: (result) async {
        final success = await cubit.reject(
          approvalRequestId: widget.item.id,
          rejectionReason: result.rejectionReason,
          rejectionActionType: result.rejectionActionType,
          penaltyAmount: result.penaltyAmount,
          penaltyOptionId: result.penaltyOptionId,
        );
        if (success && context.mounted) {
          Navigator.of(context).pop({
            'status': 3,
            'rejectionReason': result.rejectionReason,
            'rejectionActionType': result.rejectionActionType,
            'penaltyAmount': result.penaltyAmount,
          });
        }
        return success;
      },
    );
  }

  Future<void> _onRevoke(
    BuildContext context,
    AttendanceApprovalDetailCubit cubit,
    AttendanceApprovalModel detail,
  ) async {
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
      approvalRequestId: detail.id,
      revokeReason: result.revokeReason,
      attendanceAction: result.attendanceAction,
    );
    if (success && context.mounted) {
      showSuccessMessage(context: context, content: context.localizations.actionRevokedSuccessfully);
      Navigator.of(context).pop({
        'penaltyRevoked': true,
        'penaltyRevokeReason': result.revokeReason,
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = userType == UserType.companyRole;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.attendanceApprovalList.key);
    final canReview = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.attendanceApprovalAdd.key);

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: context.localizations.attendanceApproval),
        body: const AccessDeniedView(),
      );
    }

    return Scaffold(
      appBar: CustomAppBar(title: context.localizations.attendanceApproval),
      bottomNavigationBar: BlocBuilder<AttendanceApprovalDetailCubit, AttendanceApprovalDetailState>(
        builder: (context, state) {
          // Only show buttons after detail API loads successfully
          if (state.loading || state.detail == null) {
            return const SizedBox.shrink();
          }

          if (state.actionStatus is ProgressStatusProcessing || state.actionStatus is ProgressStatusSuccess) {
            return const SizedBox.shrink();
          }

          final detail = state.detail!;
          final showRevoke =
              canReviewPenalties(userType, rolePermissionList) &&
              AttendanceApprovalActionsHelper.canRevokePenalty(detail);
          if (showRevoke) {
            return BottomButtonView(
              child: AttendanceApprovalActionButton(
                label: context.localizations.approvalRevokeCurrentFinal.toUpperCase(),
                color: context.colorScheme.error,
                onPressed: () => _onRevoke(context, context.read<AttendanceApprovalDetailCubit>(), detail),
                textStyle: context.textTheme.labelMedium,
              ),
            );
          }

          if (!canReview || !AttendanceApprovalActionsHelper.shouldShowInlineActions(detail, userType)) {
            return const SizedBox.shrink();
          }

          return BottomButtonView(
            child: AttendanceApprovalInlineActionButtons(
              onReject: () => _onReject(context, context.read<AttendanceApprovalDetailCubit>(), detail),
              onApprove: () => _onApprove(context, context.read<AttendanceApprovalDetailCubit>(), detail),
            ),
          );
        },
      ),
      body: BlocBuilder<AttendanceApprovalDetailCubit, AttendanceApprovalDetailState>(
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
                  onRetry: () => context.read<AttendanceApprovalDetailCubit>().fetchDetail(widget.item.id),
                ),
              ),
            );
          }

          return SafeArea(
            child: NestedScrollView(
              headerSliverBuilder: (context, innerBoxIsScrolled) => [
                SliverToBoxAdapter(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.large, Spacing.medium),
                    child: AttendanceApprovalListItem(item: detail, onTap: () {}, isDetailView: true),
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
                  AttendanceApprovalShiftActionsTab(detail: detail, timezone: timezone),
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

class AttendanceApprovalShiftActionsTab extends StatelessWidget {
  const AttendanceApprovalShiftActionsTab({super.key, required this.detail, required this.timezone});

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
    final shiftContext = detail.shiftContext;
    final existingActions = shiftContext?.displayableExistingActions ?? const <ExistingRequestAction>[];
    final isLoading = shiftContext == null;

    return Builder(
      builder: (context) {
        return CustomScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          slivers: [
            SliverOverlapInjector(handle: NestedScrollView.sliverOverlapAbsorberHandleFor(context)),
            if (isLoading)
              const SliverToBoxAdapter(
                child: Padding(padding: EdgeInsets.all(Spacing.large), child: _ShiftActionsLoadingShimmer()),
              )
            else if (existingActions.isEmpty)
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.all(Spacing.large),
                  child: _TabEmptyState(title: l10n.attendanceApprovalNoExistingActionsFound),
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
                                l10n.attendanceApprovalExistingActionsFound,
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
                                  _buildChip(
                                    context,
                                    l10n.shift,
                                    shiftContext.shiftName ?? '—',
                                    Icons.wb_sunny_outlined,
                                  ),
                                ],
                              ),
                              const Gap(Spacing.normal),
                              Text(
                                context.localizations.attendanceApprovalExistingActionsWarning,
                                style: textTheme.bodySmall?.copyWith(
                                  color: context.colorScheme.onSurface.applyOpacity(0.7),
                                ),
                              ),
                              const Gap(Spacing.normal),
                              ...existingActions.map(
                                (action) => Padding(
                                  padding: const EdgeInsets.only(bottom: Spacing.small),
                                  child: CompactActionRow(
                                    action: action,
                                    formatDate: _formatDate,
                                    formatTime: _formatTime,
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
      },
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

class AttendanceApprovalActionHistoryTab extends StatelessWidget {
  const AttendanceApprovalActionHistoryTab({super.key, required this.detail, required this.timezone});

  final AttendanceApprovalModel detail;
  final String timezone;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final requestHistory = detail.requestActionHistory ?? const <RequestActionHistoryEntry>[];
    final shiftHistory = detail.shiftActionHistoryByRequest ?? const <ShiftActionHistoryByRequest>[];
    final isLoading = detail.shiftContext == null;

    return Builder(
      builder: (context) {
        return CustomScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          slivers: [
            SliverOverlapInjector(handle: NestedScrollView.sliverOverlapAbsorberHandleFor(context)),
            if (isLoading)
              const SliverToBoxAdapter(
                child: Padding(padding: EdgeInsets.all(Spacing.large), child: _ActionHistoryLoadingShimmer()),
              )
            else
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.all(Spacing.large),
                  child: Center(
                    child: ConstrainedBox(
                      constraints: LayoutConstraints.medium,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          if (requestHistory.isNotEmpty) ...[
                            CommonCard(
                              child: Padding(
                                padding: const EdgeInsets.all(Spacing.medium),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      l10n.attendanceApprovalThisRequest,
                                      style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                                    ),
                                    const CommonDivider(paddingSize: Spacing.medium),
                                    _ActionHistoryTimeline(entries: requestHistory, timezone: timezone),
                                  ],
                                ),
                              ),
                            ),
                            const Gap(Spacing.medium),
                          ],
                          CommonCard(
                            child: Padding(
                              padding: const EdgeInsets.all(Spacing.medium),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    l10n.attendanceApprovalFullShiftHistory,
                                    style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                                  ),
                                  const CommonDivider(paddingSize: Spacing.medium),
                                  if (shiftHistory.isEmpty)
                                    Text(
                                      l10n.attendanceApprovalNoShiftHistory,
                                      style: textTheme.bodyMedium?.copyWith(
                                        color: context.colorScheme.onSurface.applyOpacity(0.55),
                                      ),
                                    )
                                  else if (shiftHistory.every((group) => (group.entries ?? []).isEmpty))
                                    Text(
                                      l10n.attendanceApprovalNoUpdatesRecorded,
                                      style: textTheme.bodyMedium?.copyWith(
                                        color: context.colorScheme.onSurface.applyOpacity(0.55),
                                      ),
                                    )
                                  else
                                    ...shiftHistory
                                        .where((group) => (group.entries ?? []).isNotEmpty)
                                        .map(
                                          (group) => _ShiftHistoryAccordion(
                                            group: group,
                                            currentRequestId: detail.id,
                                            timezone: timezone,
                                          ),
                                        ),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}

class _ActionHistoryTimeline extends StatelessWidget {
  const _ActionHistoryTimeline({required this.entries, required this.timezone});

  final List<RequestActionHistoryEntry> entries;
  final String timezone;

  String _formatTime(DateTime? dateTime) {
    if (dateTime == null) return '—';
    return DateFormat('hh:mm a').format(dateTime.toCompanyTimeZone(timezone));
  }

  String _formatChangeLabel(BuildContext context, RequestActionHistoryEntry entry) {
    return AttendanceApprovalActionUiHelper.formatHistoryActionTakenLabel(context, entry);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final mutedColor = context.colorScheme.onSurface.applyOpacity(0.65); // Improved contrast from 0.55
    final timelineColor = context.colorScheme.onSurface.applyOpacity(0.25); // Softer timeline

    return Column(
      children: List.generate(entries.length, (index) {
        final entry = entries[index];
        final isLast = index == entries.length - 1;
        final remark = entry.remark?.trim();

        return IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Column(
                children: [
                  Container(
                    margin: const EdgeInsets.symmetric(vertical: Spacing.xSmall),
                    height: 14,
                    width: 14,
                    decoration: BoxDecoration(
                      color: timelineColor.applyOpacity(0.25),
                      shape: BoxShape.circle,
                      border: Border.all(color: timelineColor, width: 2),
                    ),
                  ),
                  if (!isLast) Expanded(child: Container(width: 1.5, color: timelineColor)),
                ],
              ),
              const Gap(Spacing.small),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.only(bottom: Spacing.medium),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        _formatTime(entry.performedAt),
                        style: textTheme.labelSmall?.copyWith(color: mutedColor, fontWeight: FontWeight.w600),
                      ),
                      const Gap(Spacing.xSmall),
                      Text.rich(
                        TextSpan(
                          children: [
                            TextSpan(
                              text: l10n.attendanceApprovalChange,
                              style: textTheme.bodyMedium?.copyWith(color: mutedColor),
                            ),
                            TextSpan(
                              text: _formatChangeLabel(context, entry),
                              style: textTheme.bodyMedium?.copyWith(
                                color: context.colorScheme.onSurface,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (remark != null && remark.isNotEmpty) ...[
                        const Gap(Spacing.xSmall),
                        Text.rich(
                          TextSpan(
                            children: [
                              TextSpan(
                                text: AttendanceApprovalActionUiHelper.isApprovalHistoryRevokeEntry(entry)
                                    ? '${l10n.revokeReason}: '
                                    : l10n.attendanceApprovalRejectionReasonColon,
                                style: textTheme.bodySmall?.copyWith(color: mutedColor),
                              ),
                              TextSpan(text: remark, style: textTheme.bodySmall),
                            ],
                          ),
                        ),
                      ],
                      const Gap(Spacing.xSmall),
                      Text(
                        l10n.attendanceApprovalByLower(
                          AttendanceApprovalActionUiHelper.formatApprovalActorDisplay(
                            context,
                            entry.performedByName,
                            entry.performedByUserType,
                          )
                        ),
                        style: textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.7)),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        );
      }),
    );
  }
}

class _ShiftHistoryAccordion extends StatelessWidget {
  const _ShiftHistoryAccordion({required this.group, required this.currentRequestId, required this.timezone});

  final ShiftActionHistoryByRequest group;
  final String currentRequestId;
  final String timezone;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final isCurrentRequest = group.approvalRequestId == currentRequestId || group.manualEntryRequestId == currentRequestId;
    final entries = group.entries ?? const <RequestActionHistoryEntry>[];
    final isManualEntry = group.manualEntryRequestId != null || group.actionType != null;
    final requestTypeLabel = isManualEntry
        ? group.manualEntryActionLabel
        : AttendanceApprovalTypeHelper.requestTypeLabel(group.requestType);

    final String inferredRequestType = (requestTypeLabel == '—' || requestTypeLabel.isEmpty)
        ? (entries.any((e) => e.newActionLabel != null && e.newActionLabel!.contains('Check-in / Check-out')) || (group.requestLabel?.contains('Check-in') ?? false) 
            ? 'Check-in / Check-out' 
            : 'Manual Entry')
        : requestTypeLabel;

    final requestNumberStr = group.requestNumber != null ? '${group.requestNumber} ' : '';

    final fullTitle = isManualEntry
        ? l10n.attendanceApprovalHistoryGroupTitle(requestNumberStr, inferredRequestType, entries.length.toString()).trimLeft()
        : l10n.attendanceApprovalHistoryGroupTitle(
            requestNumberStr,
            requestTypeLabel,
            entries.length.toString(),
          ).trimLeft();

    final splitIndex = fullTitle.lastIndexOf('(');
    final mainTitle = splitIndex != -1 ? fullTitle.substring(0, splitIndex).trim() : fullTitle;
    final subtitleText = splitIndex != -1 ? fullTitle.substring(splitIndex).trim() : '(${entries.length} updates)';
    final statusColor = AttendanceApprovalStatusHelper.color(group.status, context);

    Widget titleWidget = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Flexible(
          child: Text(
            mainTitle,
            style: textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
            overflow: TextOverflow.ellipsis,
          ),
        ),
        if (group.status != null) ...[
          const Gap(Spacing.small),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: 2),
            decoration: BoxDecoration(
              color: statusColor.applyOpacity(0.15),
              borderRadius: ShapeBorderRadius.small,
              border: Border.all(color: statusColor.applyOpacity(0.3)),
            ),
            child: Text(
              AttendanceApprovalStatusHelper.label(group.status),
              style: textTheme.labelSmall?.copyWith(
                color: statusColor,
                fontWeight: FontWeight.bold,
              ),
            ),
          ),
        ],
        if (group.supersededByRequestId != null && group.supersededByRequestLabel != null) ...[
          const Gap(Spacing.small),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: context.colorScheme.onSurface.withValues(alpha: 0.5)),
            ),
            child: Text(
              'Replaced',
              style: textTheme.labelSmall?.copyWith(
                fontWeight: FontWeight.bold,
                color: context.colorScheme.onSurface,
              ),
            ),
          ),
        ],
      ],
    );

    return Container(
      margin: const EdgeInsets.only(bottom: Spacing.small),
      decoration: BoxDecoration(
        borderRadius: ShapeBorderRadius.small,
        color: context.colorScheme.primary.applyOpacity(0.04),
        border: Border.all(
          color: context.colorScheme.primary.applyOpacity(0.25),
        ),
      ),
      child: Theme(
        data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
        child: ExpansionTile(
          key: ValueKey(group.approvalRequestId),
          initiallyExpanded: isCurrentRequest,
          tilePadding: const EdgeInsets.symmetric(horizontal: Spacing.medium),
          childrenPadding: const EdgeInsets.fromLTRB(Spacing.medium, Spacing.none, Spacing.medium, Spacing.medium),
          title: titleWidget,
          subtitle: Text(
            subtitleText,
            style: textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurface.withValues(alpha: 0.7)),
          ),
          children: [_ActionHistoryTimeline(entries: entries, timezone: timezone)],
        ),
      ),
    );
  }
}

class _TabEmptyState extends StatelessWidget {
  const _TabEmptyState({required this.title});

  final String title;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: EmptyDataView(
        icon: LottieBuilder.asset(LottieFiles.emptyView, height: 160, fit: BoxFit.cover),
        title: title,
      ),
    );
  }
}

class _ShiftActionsLoadingShimmer extends StatelessWidget {
  const _ShiftActionsLoadingShimmer();

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Padding(
            padding: const EdgeInsets.all(Spacing.medium),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const TextShimmer(width: 150),
                const Gap(Spacing.medium),
                const TextShimmer(width: double.infinity),
                const Gap(Spacing.medium),
                ...List.generate(
                  2,
                  (_) => const Padding(
                    padding: EdgeInsets.only(bottom: Spacing.small),
                    child: BoxShimmer(width: double.infinity, height: 80),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _ActionHistoryLoadingShimmer extends StatelessWidget {
  const _ActionHistoryLoadingShimmer();

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const CommonCard(
              child: Padding(
                padding: EdgeInsets.all(Spacing.medium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextShimmer(width: 120),
                    Gap(Spacing.medium),
                    BoxShimmer(width: double.infinity, height: 60),
                  ],
                ),
              ),
            ),
            const Gap(Spacing.medium),
            CommonCard(
              child: Padding(
                padding: const EdgeInsets.all(Spacing.medium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const TextShimmer(width: 150),
                    const Gap(Spacing.medium),
                    ...List.generate(
                      2,
                      (_) => const Padding(
                        padding: EdgeInsets.only(bottom: Spacing.small),
                        child: BoxShimmer(width: double.infinity, height: 50),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class AttendanceApprovalStickyTabBarHeaderDelegate extends SliverPersistentHeaderDelegate {
  AttendanceApprovalStickyTabBarHeaderDelegate({required this.child});

  final Widget child;

  // Material TabBar renders taller than FillTabBar.preferredSize (40).
  static const double extent = 48;

  @override
  double get minExtent => extent;

  @override
  double get maxExtent => extent;

  @override
  Widget build(BuildContext context, double shrinkOffset, bool overlapsContent) {
    return ColoredBox(
      color: context.colorScheme.surface,
      child: SizedBox(height: extent, child: child),
    );
  }

  @override
  bool shouldRebuild(covariant AttendanceApprovalStickyTabBarHeaderDelegate oldDelegate) {
    return child != oldDelegate.child;
  }
}
