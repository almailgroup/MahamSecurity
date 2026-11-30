import 'package:common_extensions/common_extensions.dart';
import 'package:extended_image/extended_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/attendance_approval_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/logic/view_attendance_info_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/logic/view_attendance_info_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/logic/view_attendance_info_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/view_attendance_info_screen.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_actions.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../../../../../app/routes/routes.dart';
import '../../../../../../../../core/environment/environment.dart';
import '../../widget/widget.dart';

class _StickyHeaderDelegate extends SliverPersistentHeaderDelegate {
  final Widget child;
  final double height;

  _StickyHeaderDelegate({required this.child, this.height = 48.0});

  @override
  Widget build(BuildContext context, double shrinkOffset, bool overlapsContent) {
    return Container(color: context.colorScheme.surface, alignment: Alignment.center, child: child);
  }

  @override
  double get maxExtent => height;

  @override
  double get minExtent => height;

  @override
  bool shouldRebuild(covariant SliverPersistentHeaderDelegate oldDelegate) => true;
}

String _getInitials(String? name) {
  if (name == null || name.trim().isEmpty) return '?';
  String primaryName = name.split('/')[0].trim();
  List<String> parts = primaryName.split(RegExp(r'\s+')).where((s) => s.isNotEmpty).toList();
  if (parts.isEmpty) return '?';

  if (parts.length == 1) {
    return parts[0].length <= 4 ? parts[0].toUpperCase() : parts[0].substring(0, 3).toUpperCase();
  }

  String firstInitial = parts[0][0].toUpperCase();
  String lastName = parts.last;
  return lastName.length <= 4 ? '$firstInitial ${lastName.toUpperCase()}' : '$firstInitial${lastName[0].toUpperCase()}';
}

class ViewAttendanceInfoBody extends StatelessWidget {
  final bool showAddManualEntry;
  final VoidCallback onAddTap;

  const ViewAttendanceInfoBody({super.key, required this.showAddManualEntry, required this.onAddTap});

  Future<void> _handleApprovalAction(BuildContext context, String approvalRequestId, bool isApprove) async {
    final bloc = context.read<ViewAttendanceInfoBloc>();
    final repository = RepositoryProvider.of<AttendanceApprovalRepository>(context);
    final loadingHandler = LoadingDialogHandler(context: context);

    try {
      loadingHandler.startLoading();
      final detailData = await repository.getApprovalDetail(approvalRequestId: approvalRequestId);
      loadingHandler.stopLoading();

      if (!context.mounted) return;

      bool actionTaken = false;

      if (isApprove) {
        await AttendanceApprovalActions.showApproveDialog(
          context: context,
          item: detailData,
          shiftContext: detailData.shiftContext,
          onApprove: () async {
            await repository.approveRequest(approvalRequestId: approvalRequestId);
            actionTaken = true;
            return true;
          },
        );
      } else {
        await AttendanceApprovalActions.showRejectFlow(
          context: context,
          item: detailData,
          shiftContext: detailData.shiftContext,
          onReject: (result) async {
            await repository.rejectRequest(
              approvalRequestId: approvalRequestId,
              rejectionReason: result.rejectionReason,
              rejectionActionType: result.rejectionActionType,
              penaltyAmount: result.penaltyAmount,
              penaltyOptionId: result.penaltyOptionId,
            );
            actionTaken = true;
            return true;
          },
        );
      }

      if (actionTaken && context.mounted) {
        bloc.add(RefreshAttendanceInfo());
      }
    } catch (error) {
      loadingHandler.stopLoading();
      if (!context.mounted) return;
      bloc.handleError(error, StackTrace.current);
    }
  }
  bool _canDeleteAttendance({
    required AttendanceResponse? data,
    required Attendance attendance,
    required UserType? userType,
    required List<String> rolePermissionList,
    required String timezone,
  }) {
    final hasDeleteRole = userType == UserType.company ||
        userType == UserType.siteSupervisor ||
        (userType == UserType.companyRole && rolePermissionList.contains(RolePermissionEnum.attendanceDelete.key));

    if (!hasDeleteRole) return false;

    final today = getTimezoneCurrentDate(timezone);
    final attendanceDate = data?.date?.toCompanyTimeZone(timezone);
    if (attendanceDate != null && DateUtils.isSameDay(attendanceDate, today)) return false;

    final isManualSession = attendance.manualCheckIn == true || attendance.manualCheckOut == true;
    final isCompanyCreatedManualEntry = isManualSession && data?.manualEntrySource == 2;
    if (userType == UserType.siteSupervisor && isCompanyCreatedManualEntry) return false;

    final hasPendingManualEntry = data?.pendingManualEntryRequests?.isNotEmpty == true;
    final hasBlockingPendingManualEntry = data?.pendingManualEntryRequests?.any((req) => req.actionType != 4) == true;

    if (hasBlockingPendingManualEntry || hasPendingManualEntry) return false;

    if (AttendanceApprovalPendingHelper.isRecordPending(attendance)) return false;

    return true;
  }

  bool _canEditAttendance({
    required AttendanceResponse? data,
    required Attendance attendance,
    required UserType? userType,
    required List<String> rolePermissionList,
    required String timezone,
  }) {
    final hasUpsertRole = userType == UserType.company ||
        userType == UserType.siteSupervisor ||
        (userType == UserType.companyRole && rolePermissionList.contains(RolePermissionEnum.attendanceUpsertManual.key));

    if (!hasUpsertRole) return false;

    final today = getTimezoneCurrentDate(timezone);
    final attendanceDate = data?.date?.toCompanyTimeZone(timezone);
    if (attendanceDate != null && DateUtils.isSameDay(attendanceDate, today)) return false;

    final isManualSession = attendance.manualCheckIn == true || attendance.manualCheckOut == true;
    final isCompanyCreatedManualEntry = isManualSession && data?.manualEntrySource == 2;
    if (userType == UserType.siteSupervisor && isCompanyCreatedManualEntry) return false;

    final hasPendingManualEntry = data?.pendingManualEntryRequests?.isNotEmpty == true;
    if (hasPendingManualEntry) return false;

    if (AttendanceApprovalPendingHelper.isRecordPending(attendance)) return false;

    return true;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final canActOnApproval =
        userType != UserType.companyRole ||
        rolePermissionList.contains(RolePermissionEnum.attendanceApprovalAdd.key);
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();

    return BlocBuilder<ViewAttendanceInfoBloc, ViewAttendanceInfoState>(
      builder: (context, state) {
        AttendanceResponse? data = state.attendanceResponse;
        List<Attendance> attendancesList = List<Attendance>.from(data?.attendances ?? [])
          ..sort((a, b) {
            if (a.checkIn == null && b.checkIn == null) return 0;
            if (a.checkIn == null) return 1;
            if (b.checkIn == null) return -1;
            return a.checkIn!.compareTo(b.checkIn!);
          });

        return Column(
          children: [
            if (state.isBackgroundRefreshing)
              LinearProgressIndicator(
                minHeight: 2,
                color: colorScheme.primary.applyOpacity(0.5),
                backgroundColor: Colors.transparent,
              ),
            Expanded(
              child: CustomScrollView(
                physics: const AlwaysScrollableScrollPhysics(),
          slivers: [
            SliverPadding(
              padding: const EdgeInsets.all(Spacing.large),
              sliver: SliverToBoxAdapter(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (data != null) AttendanceOverviewCard(data: data, viewInfoOnTap: () {}, isDetailView: true),
                    const Gap(Spacing.xLarge),
                    () {
                      final dayAction = data == null ? null : resolveAttendanceDayAction(data, l10n, colorScheme);
                      if (dayAction == null) return const SizedBox.shrink();
                      final badgeColor = dayAction.color;

                      return Padding(
                        padding: const EdgeInsets.only(bottom: Spacing.medium),
                        child: CommonCard(
                          padding: const EdgeInsets.all(Spacing.medium),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'DAY OVERVIEW',
                                style: textTheme.labelSmall?.copyWith(
                                  color: colorScheme.onSurfaceVariant,
                                  fontWeight: FontWeight.bold,
                                  letterSpacing: 1.2,
                                ),
                              ),
                              const Gap(Spacing.medium),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                crossAxisAlignment: CrossAxisAlignment.center,
                                children: [
                                  Text(
                                    'Final action',
                                    style: textTheme.bodyMedium?.copyWith(color: colorScheme.onSurfaceVariant),
                                  ),
                                  const Gap(Spacing.small),
                                  Flexible(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.end,
                                      children: [
                                        Container(
                                          padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: 4),
                                          decoration: BoxDecoration(
                                            color: badgeColor.applyOpacity(0.15),
                                            border: Border.all(color: badgeColor.applyOpacity(0.4)),
                                            borderRadius: BorderRadius.circular(4),
                                          ),
                                          child: Text(
                                            dayAction.title.toUpperCase(),
                                            textAlign: TextAlign.center,
                                            style: textTheme.labelSmall?.copyWith(
                                              color: badgeColor,
                                              fontWeight: FontWeight.bold,
                                            ),
                                          ),
                                        ),
                                        if (dayAction.source != null) ...[
                                          const Gap(4),
                                          Text(
                                            dayAction.source!.toUpperCase(),
                                            textAlign: TextAlign.end,
                                            style: textTheme.labelSmall?.copyWith(
                                              color: colorScheme.onSurfaceVariant,
                                              fontWeight: FontWeight.w600,
                                              fontSize: 10,
                                            ),
                                          ),
                                        ],
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      );
                    }(),
                  ],
                ),
              ),
            ),
            if (data != null && !data.pendingManualEntryRequests.isNullOrEmpty) ...[
              SliverPadding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                sliver: SliverToBoxAdapter(
                  child: ListView.separated(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    padding: const EdgeInsets.only(bottom: Spacing.medium),
                    itemCount: data.pendingManualEntryRequests!.length,
                    separatorBuilder: (context, index) => const Gap(Spacing.small),
                    itemBuilder: (context, index) {
                      final req = data.pendingManualEntryRequests![index];
                      String actionText = '';
                      if (req.actionType == 5) {
                        actionText = l10n.manualEntryAttendanceEdited;
                      } else if (req.actionType == 4) {
                        actionText = l10n.delete;
                      } else if (req.actionType == 3) {
                        actionText = l10n.attendanceApprovalAbsent;
                      } else if (req.actionType == 2) {
                        actionText = l10n.attendanceApprovalHalfDay;
                      } else if (req.actionType == 1) {
                        actionText = l10n.attendanceApprovalPenalty;
                      } else {
                        actionText = l10n.pending;
                      }

                      return CommonCard(
                        padding: const EdgeInsets.all(Spacing.medium),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Row(
                              children: [
                                const Icon(Icons.pending_actions, color: Colors.orange, size: 18),
                                const Gap(Spacing.xSmall),
                                Expanded(
                                  child: Text(
                                    'Manual $actionText pending',
                                    style: textTheme.titleSmall?.copyWith(color: Colors.orange),
                                  ),
                                ),
                              ],
                            ),
                            if (req.requestedByName != null)
                              Padding(
                                padding: const EdgeInsets.only(top: Spacing.small),
                                child: Text(
                                  'Requested By: ${req.requestedByName}',
                                  style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant),
                                ),
                              ),
                            if (req.checkInTime != null || req.checkOutTime != null)
                              Padding(
                                padding: const EdgeInsets.only(top: Spacing.xSmall),
                                child: Text(
                                  'Session Times: ${req.checkInTime ?? '--'} - ${req.checkOutTime ?? '--'}',
                                  style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant),
                                ),
                              ),
                            const Gap(Spacing.small),
                            Align(
                              alignment: Alignment.centerRight,
                              child: FilledButton.tonal(
                                onPressed: () async {
                                  final Map<String, dynamic> extra = {'initialSearch': data.guard?.name, 'status': 1};
                                  final profilePath = context.currentPath.split('/attendance').first;
                                  await context.push('$profilePath/manual-entry', extra: extra);
                                  if (context.mounted) {
                                    context.read<ViewAttendanceInfoBloc>().add(RefreshAttendanceInfo());
                                  }
                                },
                                style: FilledButton.styleFrom(
                                  backgroundColor: Colors.orange.applyOpacity(0.15),
                                  foregroundColor: Colors.orange.shade800,
                                  minimumSize: const Size(0, 36),
                                  padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                                ),
                                child: Text(AppLocalizations.of(context).reviewRequest),
                              ),
                            ),
                          ],
                        ),
                      );
                    },
                  ),
                ),
              ),
            ],
            if (data != null) ...[
              SliverPersistentHeader(
                pinned: true,
                delegate: _StickyHeaderDelegate(
                  height: 50,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text('Attendance Records', style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold)),
                        if (showAddManualEntry)
                          InkWell(
                            onTap: onAddTap,
                            child: SvgImageFromAsset.square(SvgIcons.icnAdd, color: colorScheme.onSurface, size: 24),
                          ),
                      ],
                    ),
                  ),
                ),
              ),
              if (attendancesList.isNullOrEmpty)
                SliverPadding(
                  padding: const EdgeInsets.all(
                    Spacing.large,
                  ).copyWith(top: Spacing.xLarge, bottom: context.bottomPadding),
                  sliver: SliverToBoxAdapter(
                    child: EmptyDataView(
                      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 120, fit: BoxFit.cover),
                      title: AppLocalizations.of(context).noAttendanceRecordsFound,
                    ),
                  ),
                )
              else
                SliverPadding(
                  padding: const EdgeInsets.all(
                    Spacing.large,
                  ).copyWith(top: Spacing.small, bottom: context.bottomPadding),
                  sliver: SliverList(
                    delegate: SliverChildBuilderDelegate((context, index) {
                      return Padding(
                        padding: const EdgeInsets.only(bottom: Spacing.medium),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.center,
                          children: [
                            Expanded(
                              child: CommonCard(
                                padding: const EdgeInsets.all(Spacing.medium),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.stretch,
                                  children: [
                                    // Check In Section
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        Flexible(
                                          child: Row(
                                            mainAxisSize: MainAxisSize.min,
                                            children: [
                                              SizedBox(
                                                width: 70,
                                                child: Text(
                                                  l10n.checkIn,
                                                  style: textTheme.bodySmall?.copyWith(
                                                    color: colorScheme.onSurfaceVariant,
                                                  ),
                                                ),
                                              ),
                                              SvgImageFromAsset.square(
                                                SvgIcons.icnArrowDownLeft,
                                                size: 15,
                                                color: StatusColor.of(context).success,
                                              ),
                                              const Gap(Spacing.xSmall),
                                              Flexible(
                                                child: Text(
                                                  attendancesList[index].checkIn?.convertUtcToZone(timezone, 'hh:mm a') ??
                                                      l10n.missing,
                                                  overflow: TextOverflow.ellipsis,
                                                  style: textTheme.titleSmall?.copyWith(
                                                    color: StatusColor.of(context).success,
                                                    fontFeatures: [const FontFeature.tabularFigures()],
                                                  ),
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                        const Gap(Spacing.xSmall),
                                        Row(
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            if (attendancesList[index].selfieVerifications?.imageUrl != null)
                                              GestureDetector(
                                                onTap: () => showImageDialog(
                                                  context,
                                                  attendancesList[index].selfieVerifications!.imageUrl!,
                                                ),
                                                child: const Padding(
                                                  padding: EdgeInsets.only(left: Spacing.xSmall),
                                                  child: Icon(Icons.image, size: 16, color: Colors.blueGrey),
                                                ),
                                              ),
                                            if (attendancesList[index].manualCheckIn == true) ...[
                                              const Gap(Spacing.medium),
                                              Container(
                                                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                                decoration: BoxDecoration(
                                                  color: Colors.orange.shade800,
                                                  borderRadius: BorderRadius.circular(12),
                                                ),
                                                child: Row(
                                                  mainAxisSize: MainAxisSize.min,
                                                  children: [
                                                    const Icon(Icons.edit, size: 10, color: Colors.white),
                                                    const Gap(4),
                                                    Text(
                                                      _getInitials(
                                                        attendancesList[index].manualCheckInByName ??
                                                            data.manualEntryRequestedByName ??
                                                            data.manualEntryAppliedByName,
                                                      ),
                                                      style: const TextStyle(
                                                        fontSize: 10,
                                                        color: Colors.white,
                                                        fontWeight: FontWeight.bold,
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                              ),
                                            ],
                                          ],
                                        ),
                                      ],
                                    ),
                                    AttendanceRecordApprovalStatusRow(
                                      request: attendancesList[index].checkInApprovalRequest,
                                      topLevelStatus: attendancesList[index].checkInApprovalStatus,
                                      label: l10n.attendanceApprovalLateCheckInTitle,
                                      userType: userType,
                                      onApprove: !canActOnApproval || attendancesList[index].checkInApprovalRequest?.id == null
                                          ? null
                                          : () => _handleApprovalAction(
                                                context,
                                                attendancesList[index].checkInApprovalRequest!.id,
                                                true,
                                              ),
                                      onReject: !canActOnApproval || attendancesList[index].checkInApprovalRequest?.id == null
                                          ? null
                                          : () => _handleApprovalAction(
                                                context,
                                                attendancesList[index].checkInApprovalRequest!.id,
                                                false,
                                              ),
                                    ),
                                    const Gap(Spacing.small),
                                    Divider(
                                      height: 1,
                                      thickness: 1,
                                      color: colorScheme.onPrimaryContainer.applyOpacity(0.3),
                                    ),
                                    const Gap(Spacing.small),
                                    // Check Out Section
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        Flexible(
                                          child: Row(
                                            mainAxisSize: MainAxisSize.min,
                                            children: [
                                              SizedBox(
                                                width: 70,
                                                child: Text(
                                                  l10n.checkOut,
                                                  style: textTheme.bodySmall?.copyWith(
                                                    color: colorScheme.onSurfaceVariant,
                                                  ),
                                                ),
                                              ),
                                              SvgImageFromAsset.square(
                                                SvgIcons.icnArrowUpRight,
                                                size: 15,
                                                color: colorScheme.error,
                                              ),
                                              const Gap(Spacing.xSmall),
                                              Flexible(
                                                child: Column(
                                                  crossAxisAlignment: CrossAxisAlignment.start,
                                                  mainAxisSize: MainAxisSize.min,
                                                  children: [
                                                    Text(
                                                      attendancesList[index].checkOut?.convertUtcToZone(
                                                            timezone,
                                                            'hh:mm a',
                                                          ) ??
                                                          l10n.missing,
                                                      overflow: TextOverflow.ellipsis,
                                                      style: textTheme.titleSmall?.copyWith(
                                                        color: colorScheme.error,
                                                        fontFeatures: [const FontFeature.tabularFigures()],
                                                      ),
                                                    ),
                                                    if (attendancesList[index].autoCheckedOut == true &&
                                                        attendancesList[index].checkOut != null)
                                                      Text(
                                                        l10n.autoCheckOutUpper,
                                                        overflow: TextOverflow.ellipsis,
                                                        style: textTheme.labelSmall?.copyWith(
                                                          color: colorScheme.onSurfaceVariant,
                                                          fontSize: 9,
                                                          fontWeight: FontWeight.w600,
                                                        ),
                                                      ),
                                                  ],
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                        const Gap(Spacing.xSmall),
                                        Row(
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            if (attendancesList[index].checkOutSelfieVerifications?.imageUrl != null)
                                              GestureDetector(
                                                onTap: () => showImageDialog(
                                                  context,
                                                  attendancesList[index].checkOutSelfieVerifications!.imageUrl!,
                                                ),
                                                child: const Padding(
                                                  padding: EdgeInsets.only(left: Spacing.xSmall),
                                                  child: Icon(Icons.image, size: 16, color: Colors.blueGrey),
                                                ),
                                              ),
                                            if (attendancesList[index].manualCheckOut == true) ...[
                                              const Gap(Spacing.medium),
                                              Container(
                                                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                                decoration: BoxDecoration(
                                                  color: Colors.orange.shade800,
                                                  borderRadius: BorderRadius.circular(12),
                                                ),
                                                child: Row(
                                                  mainAxisSize: MainAxisSize.min,
                                                  children: [
                                                    const Icon(Icons.edit, size: 10, color: Colors.white),
                                                    const Gap(4),
                                                    Text(
                                                      _getInitials(
                                                        attendancesList[index].manualCheckOutByName ??
                                                            data.manualEntryRequestedByName ??
                                                            data.manualEntryAppliedByName,
                                                      ),
                                                      style: const TextStyle(
                                                        fontSize: 10,
                                                        color: Colors.white,
                                                        fontWeight: FontWeight.bold,
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                              ),
                                            ],
                                          ],
                                        ),
                                      ],
                                    ),
                                    AttendanceRecordApprovalStatusRow(
                                      request: attendancesList[index].checkOutApprovalRequest,
                                      topLevelStatus: attendancesList[index].checkOutApprovalStatus,
                                      label: l10n.attendanceApprovalEarlyCheckOutTitle,
                                      userType: userType,
                                      onApprove: !canActOnApproval || attendancesList[index].checkOutApprovalRequest?.id == null
                                          ? null
                                          : () => _handleApprovalAction(
                                                context,
                                                attendancesList[index].checkOutApprovalRequest!.id,
                                                true,
                                              ),
                                      onReject: !canActOnApproval || attendancesList[index].checkOutApprovalRequest?.id == null
                                          ? null
                                          : () => _handleApprovalAction(
                                                context,
                                                attendancesList[index].checkOutApprovalRequest!.id,
                                                false,
                                              ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                            if (_canEditAttendance(
                                  data: data,
                                  attendance: attendancesList[index],
                                  userType: userType,
                                  rolePermissionList: rolePermissionList,
                                  timezone: timezone,
                                ) ||
                                _canDeleteAttendance(
                                  data: data,
                                  attendance: attendancesList[index],
                                  userType: userType,
                                  rolePermissionList: rolePermissionList,
                                  timezone: timezone,
                                )) ...[
                              const Gap(Spacing.medium),
                              Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  if (_canEditAttendance(
                                    data: data,
                                    attendance: attendancesList[index],
                                    userType: userType,
                                    rolePermissionList: rolePermissionList,
                                    timezone: timezone,
                                  )) ...[
                                    InkWell(
                                      onTap: () {
                                        context
                                            .push(
                                              '${context.currentPath}/create-manual-attendance',
                                              extra: ViewAttendanceInfoArgs(
                                                attendanceResponse: data,
                                                moduleType: AttendanceActionType.fromViewInfo.value,
                                              ),
                                            )
                                            .then((value) {
                                              if (value != null && context.mounted) {
                                                context.read<ViewAttendanceInfoBloc>().add(RefreshAttendanceInfo());
                                              }
                                            });
                                      },
                                      child: Container(
                                        width: 28,
                                        height: 28,
                                        decoration: BoxDecoration(
                                          shape: BoxShape.circle,
                                          color: colorScheme.surfaceContainerHighest,
                                        ),
                                        child: Icon(Icons.edit, color: colorScheme.onSurfaceVariant, size: 16),
                                      ),
                                    ),
                                  ],
                                  if (_canEditAttendance(
                                        data: data,
                                        attendance: attendancesList[index],
                                        userType: userType,
                                        rolePermissionList: rolePermissionList,
                                        timezone: timezone,
                                      ) &&
                                      _canDeleteAttendance(
                                        data: data,
                                        attendance: attendancesList[index],
                                        userType: userType,
                                        rolePermissionList: rolePermissionList,
                                        timezone: timezone,
                                      ))
                                    const Gap(Spacing.small),
                                  if (_canDeleteAttendance(
                                        data: data,
                                        attendance: attendancesList[index],
                                        userType: userType,
                                        rolePermissionList: rolePermissionList,
                                        timezone: timezone,
                                      )) ...[
                                    InkWell(
                                      onTap: () => onDeleteCheckInOutTime(
                                        context,
                                        onTap: () {
                                          context.pop();
                                          context.read<ViewAttendanceInfoBloc>().add(
                                            DeleteManualAttendance(id: attendancesList[index].id),
                                          );
                                        },
                                      ),
                                      child: Container(
                                        width: 28,
                                        height: 28,
                                        decoration: BoxDecoration(
                                          shape: BoxShape.circle,
                                          color: colorScheme.error.applyOpacity(0.2),
                                        ),
                                        child: Icon(Icons.delete, color: colorScheme.error, size: 18),
                                      ),
                                    ),
                                  ],
                                ],
                              ),
                            ],
                          ],
                        ),
                      );
                    }, childCount: attendancesList.length),
                  ),
                ),
            ],
              ],
            ),
            ),
          ],
        );
      },
    );
  }
}

Future<void> onDeleteCheckInOutTime(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.delete, fit: BoxFit.cover),
        title: localizations.delete,
        description: localizations.deleteDesc,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () => context.pop(),
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(localizations.delete),
              ),
            ),
          ],
        ),
      );
    },
  );
}

Future<bool> updateAttendanceDialog({
  required BuildContext context,
  int? index,
  required CheckTimeType type,
  required String attendanceId,
  required String addTimeValue,
  required TextEditingController dateController,
  required String timezone,
}) async {
  final l10n = context.localizations;
  TextEditingController timeController = TextEditingController(text: '');

  final result = await showDialog<bool>(
    context: context,
    builder: (_) {
      return CustomAlertDialog(
        title: type == CheckTimeType.checkIn ? l10n.editCheckIn : l10n.editCheckOut,
        descriptionWidget: Padding(
          padding: const EdgeInsetsGeometry.only(top: Spacing.small + 2),
          child: Column(
            spacing: Spacing.small,
            mainAxisSize: MainAxisSize.min,
            children: [
              /// date
              InputFieldDecoration(
                labelText: l10n.date,
                child: CommonTextField(
                  controller: dateController,
                  hintText: l10n.selectDate,
                  readOnly: true,
                  suffixIcon: const Icon(Icons.calendar_month),
                ),
              ),
              const Gap(Spacing.small),
              InputFieldDecoration(
                labelText: type == CheckTimeType.checkIn ? l10n.checkinTime : l10n.checkoutTime,
                child: CommonTextField(
                  controller: timeController,
                  readOnly: true,
                  onTap: () {
                    onPickTime(
                      context: context,
                      timeController: timeController,
                      type: type,
                      addTimeValue: addTimeValue,
                      timezone: timezone,
                    );
                  },
                  hintText: l10n.selectTime,
                  suffixIcon: const SvgImageFromAsset.square(SvgIcons.icnShift, size: 20),
                ),
              ),
            ],
          ),
        ),
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () => context.pop(),
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(context.localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  if (timeController.text.isNullOrEmpty) {
                    showErrorMessage(
                      context: context,
                      content: l10n.pleaseSelectTime(
                        type == CheckTimeType.checkIn
                            ? l10n.checkinTime.toLowerCase()
                            : l10n.checkoutTime.toLowerCase(),
                      ),
                    );
                    return;
                  }
                  context.pop();
                  String formattedDate = dateController.text;
                  try {
                    final parsedDate = DateFormat('dd/MM/yyyy').parse(dateController.text);
                    formattedDate = DateFormat('yyyy-MM-dd').format(parsedDate);
                  } catch (_) {}

                  context.read<ViewAttendanceInfoBloc>().add(
                    EditManualAttendance(
                      type: type == CheckTimeType.checkIn ? 1 : 2,
                      attendanceId: attendanceId,
                      date: formattedDate,
                      time: timeController.text.convertToHHmmFormat(
                        inputFormat: DateFormat('hh:mm a'),
                        outputFormat: DateFormat('HH:mm'),
                      ),
                    ),
                  );
                },
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(l10n.update),
              ),
            ),
          ],
        ),
        descriptionTextAlign: AlignmentDirectional.center,
      );
    },
  );

  return result ?? false;
}

Future<void> onPickTime({
  required BuildContext context,
  required TextEditingController timeController,
  required CheckTimeType type,
  required String addTimeValue,
  required String timezone,
}) async {
  await onTimePickerOpen(context).then((value) {
    if (value == null) return;
    DateTime now = getTimezoneCurrentDate(timezone);
    if (type == CheckTimeType.checkOut) {
      final tempVal = addTimeValue.parseTimeOfDay;
      final tempVal2 = value;

      if ((tempVal.hour > tempVal2.hour || tempVal.minute > tempVal2.minute) && context.mounted) {
        return showErrorMessage(context: context, content: AppLocalizations.of(context).checkOutLowerDes);
      }
    } else if (!addTimeValue.isNullOrEmpty) {
      final tempVal = value;
      final tempVal2 = addTimeValue.parseTimeOfDay;

      if ((tempVal.hour > tempVal2.hour || tempVal.minute > tempVal2.minute) && context.mounted) {
        return showErrorMessage(context: context, content: AppLocalizations.of(context).checkInGreaterDes);
      }
    }

    DateTime timePickedDateTime = DateTime(now.year, now.month, now.day, value.hour, value.minute);
    timeController.text = DateFormat('hh:mm a').format(timePickedDateTime);
  });
}

Future<void> showImageDialog(BuildContext context, String imageUrl) {
  final url = imageUrl.startsWith('http') ? imageUrl : '${AppEnvironment.fromDartEnvironment().imageBaseUrl}$imageUrl';

  return showDialog(
    context: context,
    builder: (_) => Dialog(
      backgroundColor: Colors.transparent,
      insetPadding: const EdgeInsets.all(Spacing.medium),
      child: Stack(
        alignment: Alignment.center,
        children: [
          ExtendedImage.network(
            url,
            fit: BoxFit.contain,
            mode: ExtendedImageMode.gesture,
            initGestureConfigHandler: (state) {
              return GestureConfig(
                minScale: 0.9,
                animationMinScale: 0.7,
                maxScale: 3.0,
                animationMaxScale: 3.5,
                speed: 1.0,
                inertialSpeed: 100.0,
                initialScale: 1.0,
                inPageView: false,
                initialAlignment: InitialAlignment.center,
              );
            },
          ),
          Positioned(
            top: 0,
            right: 0,
            child: IconButton(
              icon: const Icon(Icons.close, color: Colors.white, size: 30),
              onPressed: () => Navigator.pop(context),
            ),
          ),
        ],
      ),
    ),
  );
}
