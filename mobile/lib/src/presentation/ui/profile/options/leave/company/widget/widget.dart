import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/company/logic/company_leave_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/widgets/leave_approval_action_helper.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

import '../../../../../../../core/core.dart';
import '../../../../../../logic/user_profile.dart';

class CompanyLeaveItemView extends StatelessWidget {
  const CompanyLeaveItemView({
    super.key,
    required this.data,
    required this.onTapReject,
    required this.onTapApprove,
    required this.onTapCancel,
    required this.onLeaveTap,
    this.showApproveRejectActions = true,
    this.showCancelAction = false,
  });

  final LeaveResponseData data;
  final VoidCallback onTapReject;
  final VoidCallback onTapApprove;
  final VoidCallback onTapCancel;
  final VoidCallback onLeaveTap;
  final bool showApproveRejectActions;
  final bool showCancelAction;

  String _resolveLeaveTypeLabel(BuildContext context) {
    final leaveName = data.leaveName?.trim();
    if (leaveName != null && leaveName.isNotEmpty) return leaveName;
    return data.leaveType?.getLocalizedValue() ?? LeaveRequestType.unpaid.getLocalizedValue();
  }

  Widget _buildEmployeeAvatar(Color statusColor) {
    final profileImage = data.userId?.profileImage;
    if (profileImage.isNullOrEmpty) {
      return CircleAvatar(
        backgroundColor: statusColor.applyOpacity(0.08),
        radius: 24,
        child: Icon(Icons.person_outline, size: 24, color: statusColor),
      );
    }

    return CircleAvatar(
      radius: 24,
      backgroundColor: statusColor.applyOpacity(0.08),
      child: ClipOval(
        child: NetworkImageBuilder(
          imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}$profileImage',
          fit: BoxFit.cover,
          height: 48,
          width: 48,
          placeholderBuilder: (context) => Icon(Icons.person_outline, size: 24, color: statusColor),
        ),
      ),
    );
  }

  Widget _buildDetailRow({
    required BuildContext context,
    required String label,
    required String value,
    int valueMaxLines = 2,
  }) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          flex: 2,
          child: Text(
            label,
            style: textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w500, color: colorScheme.onSurfaceVariant),
          ),
        ),
        Expanded(
          flex: 3,
          child: Text(
            value,
            maxLines: valueMaxLines,
            overflow: TextOverflow.ellipsis,
            style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface, fontWeight: FontWeight.w600),
          ),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme, :textTheme) = context.theme;
    final dateFormat = DateFormat('MMM d, yyyy');
    final localizations = context.localizations;
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    final startDate = (DateTime.tryParse(data.leaveDate?[0].date ?? '') ?? DateTime.now()).toCompanyTimeZone(timezone);
    final lastIndex = data.leaveDate?.length ?? 0;
    final endDate = lastIndex > 0
        ? (DateTime.tryParse(data.leaveDate![lastIndex - 1].date ?? '') ?? DateTime.now()).toCompanyTimeZone(timezone)
        : startDate;
    final isSameDate = startDate.isAtSameMomentAs(endDate);
    final dateRange = isSameDate
        ? dateFormat.format(startDate)
        : '${dateFormat.format(startDate)} - ${dateFormat.format(endDate)}';
    final guardName = data.userId?.name ?? localizations.unknown;
    final guardEmail = data.userId?.email ?? '';
    final siteName = data.siteName?.trim() ?? '';
    final leaveTypeLabel = _resolveLeaveTypeLabel(context);
    final leaveCode = data.leaveCode?.trim();
    final rawTotalDays = data.totalDays?.toDouble() ?? 0;
    final totalDays = rawTotalDays % 1 == 0 ? rawTotalDays.toInt() : rawTotalDays;
    final status = data.status ?? LeaveRequestStatus.pending;
    final siteStatus = LeaveApprovalActionHelper.siteStatusOf(data) ?? LeaveRequestStatus.pending;
    final companyStatus = LeaveApprovalActionHelper.companyStatusOf(data) ?? LeaveRequestStatus.pending;
    final showOnlyCancelledLabel = LeaveApprovalActionHelper.isLeaveCancelled(data);
    final showEditButton = LeaveApprovalActionHelper.canEdit(data);
    final appliedReason = data.reason?.trim() ?? '';
    final rejectionText = (data.companyRejectionReason ?? data.rejectionReason ?? '').trim();
    final appliedByName = data.appliedBy?.name?.trim();
    final actionByName = data.companyActionBy?.name ?? data.approvedBy?.name;
    final attachmentCount = (data.documents ?? data.document)?.length ?? 0;
    final durationType = data.leaveDate?.firstOrNull?.durationType;
    final durationLabel = durationType == null
        ? null
        : LeaveOptions.values
              .firstWhere((e) => e.value == durationType, orElse: () => LeaveOptions.fullDay)
              .getLocalizedValue();

    final statusTheme = context.theme.extension<StatusColor>();
    final Color itemStatusColor = _leaveStatusColor(context, status, statusTheme);
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isCompanyRole = userType == UserType.companyRole;
    final canUpdateLeave =
        userType == UserType.siteSupervisor ||
        !isCompanyRole ||
        rolePermissionList.contains(RolePermissionEnum.leaveUpdate.key);
    final showActionRow = (canUpdateLeave && showEditButton) || showApproveRejectActions || showCancelAction;

    return GestureDetector(
      onTap: onLeaveTap,
      child: Center(
        child: ConstrainedBox(
          constraints: LayoutConstraints.medium,
          child: CommonCard(
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsetsGeometry.only(
                    top: Spacing.medium,
                    left: Spacing.medium,
                    right: Spacing.medium,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          _buildEmployeeAvatar(itemStatusColor),
                          const Gap(Spacing.normal),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(guardName, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold)),
                                if (guardEmail.isNotEmpty) ...[
                                  const Gap(2),
                                  Text(
                                    guardEmail,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant),
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ],
                      ),
                      const Gap(Spacing.normal),
                      if (showOnlyCancelledLabel)
                        const Align(
                          alignment: AlignmentDirectional.centerStart,
                          child: StatusContainer(status: LeaveRequestStatus.cancelled),
                        )
                      else if (data.isSiteSupervisorSubject)
                        _LeaveActorStatusTile(
                          label: localizations.companyStatus,
                          status: companyStatus,
                        )
                      else
                        Row(
                          children: [
                            Expanded(
                              child: _LeaveActorStatusTile(
                                label: localizations.siteStatus,
                                status: siteStatus,
                              ),
                            ),
                            const Gap(Spacing.small),
                            Expanded(
                              child: _LeaveActorStatusTile(
                                label: localizations.companyStatus,
                                status: companyStatus,
                              ),
                            ),
                          ],
                        ),
                      const Gap(Spacing.normal),
                      _buildDetailRow(
                        context: context,
                        label: localizations.leaveType,
                        value: (leaveCode != null && leaveCode.isNotEmpty)
                            ? '$leaveTypeLabel ($leaveCode)'
                            : leaveTypeLabel,
                      ),
                      if (siteName.isNotEmpty) ...[
                        const Gap(Spacing.xSmall),
                        _buildDetailRow(context: context, label: localizations.siteName, value: siteName),
                      ],
                      const Gap(Spacing.small),
                      _buildDetailRow(context: context, label: localizations.dateRange, value: dateRange),
                      const Gap(Spacing.xSmall),
                      Wrap(
                        spacing: Spacing.xSmall,
                        runSpacing: Spacing.xSmall,
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                            decoration: BoxDecoration(
                              border: Border.all(color: colorScheme.outline.applyOpacity(0.25)),
                              borderRadius: ShapeBorderRadius.large,
                            ),
                            child: Text(
                              '$totalDays ${totalDays == 1 ? localizations.day : localizations.days}',
                              style: textTheme.labelMedium?.copyWith(
                                color: colorScheme.onSurface,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                          if (isSameDate && durationLabel != null)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                              decoration: BoxDecoration(
                                color: colorScheme.surfaceContainerHighest,
                                borderRadius: ShapeBorderRadius.small,
                              ),
                              child: Text(
                                durationLabel,
                                style: textTheme.labelSmall?.copyWith(
                                  color: colorScheme.onSurfaceVariant,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                          if (attachmentCount > 0)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                              decoration: BoxDecoration(
                                color: colorScheme.surfaceContainerHighest,
                                borderRadius: ShapeBorderRadius.large,
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(Icons.attach_file_rounded, size: 14, color: colorScheme.onSurfaceVariant),
                                  const Gap(4),
                                  Text(
                                    localizations.attachmentCount(attachmentCount),
                                    style: textTheme.labelSmall?.copyWith(
                                      color: colorScheme.onSurfaceVariant,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                        ],
                      ),
                      if (appliedReason.isNotEmpty) ...[
                        const Gap(Spacing.small),
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(Spacing.small),
                          decoration: BoxDecoration(
                            color: colorScheme.surfaceContainerHighest,
                            borderRadius: ShapeBorderRadius.small,
                          ),
                          child: Text(
                            '${localizations.reason}: $appliedReason',
                            style: textTheme.bodySmall?.copyWith(
                              color: colorScheme.onSurfaceVariant,
                              fontWeight: FontWeight.w500,
                            ),
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                      if (status == LeaveRequestStatus.rejected && rejectionText.isNotEmpty) ...[
                        const Gap(Spacing.small),
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(Spacing.small),
                          decoration: BoxDecoration(
                            color: colorScheme.error.applyOpacity(0.05),
                            borderRadius: ShapeBorderRadius.small,
                            border: Border.all(color: colorScheme.error.applyOpacity(0.12)),
                          ),
                          child: Text(
                            localizations.reasonRejection(rejectionText),
                            style: textTheme.bodySmall?.copyWith(color: colorScheme.error, fontWeight: FontWeight.w500),
                          ),
                        ),
                      ],
                      if (appliedByName != null &&
                          appliedByName.isNotEmpty &&
                          status == LeaveRequestStatus.pending) ...[
                        const Gap(Spacing.xSmall),
                        Text(
                          '${localizations.leaveRequestRaised} · $appliedByName',
                          style: textTheme.bodySmall?.copyWith(
                            color: colorScheme.onSurfaceVariant,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ],
                      if (actionByName != null &&
                          actionByName.isNotEmpty &&
                          (status == LeaveRequestStatus.approved || status == LeaveRequestStatus.rejected)) ...[
                        const Gap(Spacing.xSmall),
                        Text(
                          status == LeaveRequestStatus.rejected
                              ? localizations.rejectedBy(actionByName)
                              : localizations.approvedBy(actionByName),
                          style: textTheme.bodySmall?.copyWith(
                            color: colorScheme.onSurfaceVariant,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ],
                    ],
                  ),
                ),

                if (showActionRow) ...[
                  const Gap(Spacing.xMedium),
                  const CommonDivider(paddingSize: Spacing.none),
                  Row(
                    children: [
                      if (canUpdateLeave && showEditButton) ...[
                        Expanded(
                          child: CommonTileButton(
                            onTap: () {
                              context
                                  .push(
                                    '${context.currentPath}/apply-leave',
                                    extra: data.copyWith(moduleType: FormActionType.edit.value),
                                  )
                                  .then((value) {
                                    if (value == true && context.mounted) {
                                      context.read<CompanyLeaveHistoryBloc>().add(const RefreshPaginationList());
                                    }
                                  });
                            },
                            text: context.localizations.edit,
                            color: colorScheme.onPrimaryContainer,
                          ),
                        ),
                        if (showCancelAction || showApproveRejectActions) const CommonVerticalDivider(),
                      ],
                      if (showCancelAction) ...[
                        Expanded(
                          child: CommonTileButton(
                            onTap: onTapCancel,
                            text: context.localizations.cancel,
                            color: colorScheme.error,
                          ),
                        ),
                        if (showApproveRejectActions) const CommonVerticalDivider(),
                      ],
                      if (showApproveRejectActions) ...[
                        Expanded(
                          child: CommonTileButton(
                            onTap: onTapReject,
                            text: context.localizations.reject,
                            color: colorScheme.error,
                          ),
                        ),
                        const CommonVerticalDivider(),
                        Expanded(
                          child: CommonTileButton(
                            onTap: onTapApprove,
                            text: context.localizations.approve,
                            color: statusTheme?.success ?? AppColors.green,
                          ),
                        ),
                      ],
                    ],
                  ),
                ],
                if (!showActionRow) const Gap(Spacing.medium),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

Color _leaveStatusColor(BuildContext context, LeaveRequestStatus status, StatusColor? statusTheme) {
  return switch (status) {
    LeaveRequestStatus.pending => statusTheme?.pending ?? const Color(0xFFF5AF19),
    LeaveRequestStatus.approved => statusTheme?.success ?? const Color(0xFF00AA73),
    LeaveRequestStatus.rejected => context.colorScheme.error,
    LeaveRequestStatus.cancelled || LeaveRequestStatus.all => statusTheme?.inProgress ?? const Color(0xFFFF6B00),
  };
}

class _LeaveActorStatusTile extends StatelessWidget {
  const _LeaveActorStatusTile({required this.label, required this.status});

  final String label;
  final LeaveRequestStatus status;

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final statusTheme = context.theme.extension<StatusColor>();
    final mutedColor = colorScheme.onSurface.applyOpacity(0.45);
    final statusColor = _leaveStatusColor(context, status, statusTheme);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.small + 2, vertical: Spacing.small),
      decoration: BoxDecoration(
        color: colorScheme.onSurface.applyOpacity(0.04),
        borderRadius: ShapeBorderRadius.medium,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label.toUpperCase(),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: textTheme.labelSmall?.copyWith(
              color: mutedColor,
              fontWeight: FontWeight.w600,
              fontSize: 10,
              letterSpacing: 0.5,
            ),
          ),
          const Gap(3),
          Text(
            status.getLocalizedValue().toUpperCase(),
            style: textTheme.bodySmall?.copyWith(color: statusColor, fontWeight: FontWeight.w600),
          ),
        ],
      ),
    );
  }
}

class CompanyLeaveItemShimmer extends StatelessWidget {
  const CompanyLeaveItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          child: Padding(
            padding: EdgeInsets.only(top: Spacing.medium, left: Spacing.medium, right: Spacing.medium),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                /// Avatar + Name + Status row
                Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    IconShimmer(),
                    Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          TextShimmer(width: 140), // Name
                        ],
                      ),
                    ),
                    TextShimmer(width: 80), // Simulated status container
                  ],
                ),
                Gap(Spacing.xMedium),

                /// Leave Type
                Row(
                  children: [
                    Expanded(child: TextShimmer(width: 80)),
                    Gap(Spacing.small),
                    Expanded(flex: 2, child: TextShimmer(width: 120)),
                  ],
                ),
                Gap(Spacing.xSmall),

                /// Date Range
                Row(
                  children: [
                    Expanded(child: TextShimmer(width: 80)),
                    Gap(Spacing.small),
                    Expanded(flex: 2, child: TextShimmer(width: 160)),
                  ],
                ),
                Gap(Spacing.xSmall),

                /// Total Days
                Row(
                  children: [
                    Expanded(child: TextShimmer(width: 80)),
                    Gap(Spacing.small),
                    Expanded(flex: 2, child: TextShimmer(width: 60)),
                  ],
                ),
                Gap(Spacing.xSmall),

                /// Reason (1–2 lines)
                TextShimmer(width: double.infinity),
                Gap(Spacing.xSmall),
                TextShimmer(width: double.infinity),
                Gap(Spacing.medium),

                /// Action buttons
                CommonDivider(paddingSize: Spacing.none),
                Row(
                  children: [
                    Expanded(
                      child: Center(child: TextShimmer(width: 60)), // Reject
                    ),
                    CommonVerticalDivider(),
                    Expanded(
                      child: Center(child: TextShimmer(width: 60)), // Approve
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class SliverLeaveBalance extends StatelessWidget {
  const SliverLeaveBalance({
    super.key,
    required this.leaves,
    required this.onLeaveTap,
    required this.onTapReject,
    required this.onTapApprove,
    required this.onTapCancel,
  });

  final List<LeaveResponseData> leaves;
  final void Function(LeaveResponseData leave) onLeaveTap;
  final void Function(LeaveResponseData leave) onTapReject;
  final void Function(LeaveResponseData leave) onTapApprove;
  final void Function(LeaveResponseData leave) onTapCancel;

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = userType == UserType.companyRole;
    final canUpdateLeaveStatus = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.leaveStatusUpdate.key);
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();

    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large),
      sliver: SliverList.separated(
        itemCount: leaves.length,
        itemBuilder: (context, index) {
          final leave = leaves[index];
          final showApproveRejectActions =
              canUpdateLeaveStatus && LeaveApprovalActionHelper.isActionable(leave: leave, userType: userType);
          final showCancelAction = LeaveApprovalActionHelper.canCancel(
            leave: leave,
            userType: userType,
            permissions: rolePermissionList,
            timezone: timezone,
          );

          return CompanyLeaveItemView(
            data: leave,
            showApproveRejectActions: showApproveRejectActions,
            showCancelAction: showCancelAction,
            onLeaveTap: () => onLeaveTap(leave),
            onTapReject: () => onTapReject(leave),
            onTapApprove: () => onTapApprove(leave),
            onTapCancel: () => onTapCancel(leave),
          );
        },
        separatorBuilder: (context, index) => const Gap(Spacing.normal),
      ),
    );
  }
}

Future<void> onApproveLeave(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        // icon: LottieBuilder.asset(LottieFiles., fit: BoxFit.cover),
        title: localizations.approve,
        description: localizations.approveDesc,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  context.pop();
                },
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(context.localizations.approve),
              ),
            ),
          ],
        ),
      );
    },
  );
}

Future<void> onRejectLeave(BuildContext context, {VoidCallback? onTap, required Widget reasonTextField}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        // icon: LottieBuilder.asset(LottieFiles., fit: BoxFit.cover),
        title: context.localizations.reject,
        description: context.localizations.areYouSureYouWantToRejectTheLeaveIf,
        action: Column(
          children: [
            reasonTextField,
            const Gap(Spacing.xMedium),
            Row(
              spacing: Spacing.small,
              children: [
                Flexible(
                  child: ElevatedButton(
                    onPressed: () {
                      context.pop();
                    },
                    style: ElevatedButtonSecondaryStyle(context),
                    child: Text(localizations.cancel),
                  ),
                ),
                Flexible(
                  child: ElevatedButton(
                    onPressed: onTap,
                    style: ElevatedButtonPrimaryStyle(context, buttonColor: context.colorScheme.error),
                    child: Text(context.localizations.reject),
                  ),
                ),
              ],
            ),
          ],
        ),
      );
    },
  );
}

class StatusContainer extends StatelessWidget {
  final LeaveRequestStatus status;

  const StatusContainer({required this.status, super.key});

  @override
  Widget build(BuildContext context) {
    final statusTheme = context.theme.extension<StatusColor>();
    final Color statusColor = _leaveStatusColor(context, status, statusTheme);

    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(6),
        color: statusColor.applyOpacity(0.08),
        border: Border.all(color: statusColor.applyOpacity(0.2), width: 1),
      ),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      child: Text(
        status.getLocalizedValue().capitalize,
        style: context.textTheme.labelSmall?.copyWith(
          color: statusColor,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.2,
        ),
      ),
    );
  }
}

/// filter Leave dialog
Future<Map<String, String?>?> filterLeaveDialog({
  required BuildContext context,
  required String? selectStatus,
  required String? selectLeaveType,
  required TextEditingController fromDateController,
  required TextEditingController toDateController,
  required DateTime joinDate,
  VoidCallback? onClearFilter,
}) async {
  final l10n = context.localizations;
  List<String?> statusList = LeaveRequestStatus.values
      .map((element) => element.getLocalizedValue().toLowerCase().capitalize)
      .toList();
  List<String?> leaveTypeList = LeavePolicy.values.map((element) => element.getLocalizedValue()).toList();
  final commonRepo = RepositoryProvider.of<CommonRepository>(context);
  final timezone = commonRepo.getCompanyTimeZone();
  DateTime now = getTimezoneCurrentDate(timezone);

  String? tempStatus = selectStatus;
  String? tempLeaveType = selectLeaveType;

  return await showModalBottomSheet<Map<String, String?>>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (dialogContext) {
      return StatefulBuilder(
        builder: (ctx, setState) {
          return CommonFilterBottomSheet(
            title: l10n.filter,
            subtitle: '${l10n.leave} ${l10n.filter}',
            onClear: onClearFilter != null
                ? () {
                    onClearFilter();
                    ctx.pop();
                  }
                : null,
            onApply: () {
              if (ctx.mounted) {
                ctx.pop({
                  'selectStatus': tempStatus,
                  'selectLeaveType': tempLeaveType,
                  'startDate': CommonDateFilterField.toApiDate(fromDateController.text),
                  'endDate': CommonDateFilterField.toApiDate(toDateController.text),
                });
              }
            },
            child: Column(
              spacing: Spacing.medium,
              mainAxisSize: MainAxisSize.min,
              children: [
                InputFieldDecoration(
                  labelText: l10n.selectStatus,
                  child: CustomDropDown<String?>(
                    items: statusList,
                    value: tempStatus,
                    dropDownPadding: false,
                    onChanged: (value) => setState(() => tempStatus = value),
                    hintText: l10n.selectStatus,
                  ),
                ),
                InputFieldDecoration(
                  labelText: l10n.selectLeaveType,
                  child: CustomDropDown<String?>(
                    dropDownPadding: false,
                    items: leaveTypeList,
                    value: tempLeaveType,
                    onChanged: (value) => setState(() => tempLeaveType = value),
                    hintText: l10n.selectLeaveType,
                  ),
                ),
                CommonDateRangeRow(
                  fromDateController: fromDateController,
                  toDateController: toDateController,
                  firstDate: joinDate,
                  lastDate: now.copyWith(year: now.year + 5),
                ),
              ],
            ),
          );
        },
      );
    },
  );
}
